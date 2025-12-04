import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { accountsApi } from '../api/client';
import Card from '../components/Card';
import { formatCurrency } from '../lib/utils';
import type { Account } from '../types';

export default function Accounts() {
  const queryClient = useQueryClient();
  const [isCreating, setIsCreating] = useState(false);
  const [uploadingAccountId, setUploadingAccountId] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [newAccount, setNewAccount] = useState({
    name: '',
    institution: '',
    type: 'bank' as Account['type'],
    accountNumberMasked: '',
  });

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => accountsApi.getAll().then((res) => res.data),
  });

  const createMutation = useMutation({
    mutationFn: accountsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      setIsCreating(false);
      setNewAccount({ name: '', institution: '', type: 'bank', accountNumberMasked: '' });
    },
  });

  const uploadMutation = useMutation({
    mutationFn: ({ accountId, file }: { accountId: string; file: File }) =>
      accountsApi.importCSV(accountId, file),
    onSuccess: (response, variables) => {
      setUploadResult(response.data);
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
    },
  });

  const handleFileUpload = (accountId: string, file: File) => {
    uploadMutation.mutate({ accountId, file });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-800">Accounts</h1>
        <button
          onClick={() => setIsCreating(true)}
          className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
        >
          + Add Account
        </button>
      </div>

      {/* Account Creation Form */}
      {isCreating && (
        <Card>
          <h3 className="text-lg font-semibold mb-4">Create New Account</h3>
          <div className="space-y-4">
            <input
              type="text"
              placeholder="Account Name"
              className="w-full px-3 py-2 border rounded-lg"
              value={newAccount.name}
              onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })}
            />
            <input
              type="text"
              placeholder="Institution (optional)"
              className="w-full px-3 py-2 border rounded-lg"
              value={newAccount.institution}
              onChange={(e) => setNewAccount({ ...newAccount, institution: e.target.value })}
            />
            <select
              className="w-full px-3 py-2 border rounded-lg"
              value={newAccount.type}
              onChange={(e) => setNewAccount({ ...newAccount, type: e.target.value as Account['type'] })}
            >
              <option value="bank">Bank</option>
              <option value="credit_card">Credit Card</option>
              <option value="savings">Savings</option>
              <option value="investment">Investment</option>
              <option value="loan">Loan</option>
            </select>
            <input
              type="text"
              placeholder="Account Number (masked, e.g., ****1234)"
              className="w-full px-3 py-2 border rounded-lg"
              value={newAccount.accountNumberMasked}
              onChange={(e) => setNewAccount({ ...newAccount, accountNumberMasked: e.target.value })}
            />
            <div className="flex gap-2">
              <button
                onClick={() => createMutation.mutate(newAccount)}
                disabled={!newAccount.name || !newAccount.type}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:bg-gray-300"
              >
                Create
              </button>
              <button
                onClick={() => setIsCreating(false)}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
              >
                Cancel
              </button>
            </div>
          </div>
        </Card>
      )}

      {/* Account List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {accounts.map((account) => (
          <Card key={account._id}>
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-800">{account.name}</h3>
                <p className="text-sm text-gray-500">{account.institution}</p>
                <p className="text-xs text-gray-400 mt-1">{account.accountNumberMasked}</p>
              </div>
              <span className="px-2 py-1 bg-primary-100 text-primary-700 rounded text-xs font-medium">
                {account.type.replace('_', ' ').toUpperCase()}
              </span>
            </div>

            <div className="text-2xl font-bold text-gray-800 mb-4">
              {formatCurrency(account.currentBalance || 0)}
            </div>

            <div className="mt-4">
              <label className="block">
                <span className="text-sm font-medium text-gray-700 mb-2 block">
                  Upload CSV Transactions
                </span>
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleFileUpload(account._id, file);
                      setUploadingAccountId(account._id);
                    }
                  }}
                  className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
                />
              </label>
            </div>
          </Card>
        ))}
      </div>

      {/* Upload Result Modal */}
      {uploadResult && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-lg w-full">
            <h3 className="text-lg font-semibold mb-4">Import Results</h3>
            <div className="space-y-2 mb-4">
              <p>Total Rows: {uploadResult.totalRows}</p>
              <p className="text-green-600">Imported: {uploadResult.importedCount}</p>
              <p className="text-yellow-600">Duplicates: {uploadResult.duplicateCount}</p>
              <p className="text-red-600">Errors: {uploadResult.errorCount}</p>
            </div>
            {uploadResult.errors?.length > 0 && (
              <div className="mb-4">
                <h4 className="font-medium text-sm mb-2">Errors:</h4>
                <div className="max-h-32 overflow-y-auto text-sm text-red-600">
                  {uploadResult.errors.map((err: any, i: number) => (
                    <div key={i}>
                      Row {err.row}: {err.error}
                    </div>
                  ))}
                </div>
              </div>
            )}
            <button
              onClick={() => setUploadResult(null)}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
