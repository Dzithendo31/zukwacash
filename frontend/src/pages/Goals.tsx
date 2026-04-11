import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { goalsApi } from '@/api/ai';

export default function Goals() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['goals'],
    queryFn: () => goalsApi.list().then((r) => r.data),
  });

  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');

  const createGoal = useMutation({
    mutationFn: goalsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      setName('');
      setTargetAmount('');
      setTargetDate('');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !targetAmount || !targetDate) return;
    createGoal.mutate({
      name,
      targetAmount: Number(targetAmount),
      targetDate,
    });
  };

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Goals</h1>

      <form onSubmit={handleSubmit} className="border rounded p-4 space-y-2">
        <h2 className="font-semibold">New Goal</h2>
        <input
          className="border rounded p-2 w-full"
          placeholder="Name (e.g. Emergency fund)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className="border rounded p-2 w-full"
          type="number"
          placeholder="Target amount (ZAR)"
          value={targetAmount}
          onChange={(e) => setTargetAmount(e.target.value)}
        />
        <input
          className="border rounded p-2 w-full"
          type="date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
        />
        <button
          type="submit"
          className="bg-primary text-primary-foreground rounded px-4 py-2"
          disabled={createGoal.isPending}
        >
          {createGoal.isPending ? 'Creating…' : 'Create Goal'}
        </button>
      </form>

      {isLoading && <p>Loading goals…</p>}
      {data?.goals.length === 0 && <p>No goals yet.</p>}

      {data?.goals.map((progress) => {
        const pct = Math.min(
          100,
          (progress.goal.currentAmount / progress.goal.targetAmount) * 100
        );
        return (
          <div key={progress.goal._id} className="border rounded p-4">
            <div className="flex justify-between mb-2">
              <h3 className="font-semibold">{progress.goal.name}</h3>
              <span
                className={progress.onTrack ? 'text-green-600' : 'text-orange-500'}
              >
                {progress.onTrack ? 'On track' : 'Off track'}
              </span>
            </div>
            <p>
              R{progress.goal.currentAmount.toFixed(0)} / R
              {progress.goal.targetAmount.toFixed(0)} ({pct.toFixed(0)}%)
            </p>
            <div className="w-full bg-muted rounded-full h-2 my-2">
              <div
                className="bg-primary h-2 rounded-full"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-sm">
              Need R{progress.requiredMonthlySavings.toFixed(0)}/mo · saving R
              {progress.projectedMonthlySavings.toFixed(0)}/mo
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              {progress.recommendation}
            </p>
          </div>
        );
      })}
    </div>
  );
}
