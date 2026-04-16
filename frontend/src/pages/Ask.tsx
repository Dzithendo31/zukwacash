import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { advancedApi, type NlQueryResult } from '@/api/ai';

/**
 * Natural-language query page: type a question like "how much did I spend
 * on fuel last month?" and the backend parses it into a filter spec and
 * executes it against Mongo.
 */
export default function Ask() {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<Array<{ q: string; result: NlQueryResult }>>([]);

  const ask = useMutation({
    mutationFn: (q: string) => advancedApi.nlQuery(q).then((r) => r.data),
    onSuccess: (result, q) => {
      setHistory((prev) => [{ q, result }, ...prev]);
      setQuestion('');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    ask.mutate(question);
  };

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Ask</h1>
      <p className="text-muted-foreground">
        Ask a question about your transactions in plain English.
      </p>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          className="border rounded p-2 flex-1"
          placeholder='e.g. "how much did I spend on groceries last month?"'
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button
          type="submit"
          className="bg-primary text-primary-foreground rounded px-4 py-2"
          disabled={ask.isPending}
        >
          {ask.isPending ? 'Thinking…' : 'Ask'}
        </button>
      </form>

      {history.map((item, i) => (
        <div key={i} className="border rounded p-4">
          <p className="font-semibold">{item.q}</p>
          <p className="text-sm text-muted-foreground mb-2">
            {item.result.parsed.explanation}
          </p>
          {item.result.answer.kind === 'scalar' && (
            <p className="text-2xl font-bold">
              R{Math.abs(item.result.answer.value ?? 0).toFixed(0)}
            </p>
          )}
          {item.result.answer.kind === 'grouped' && (
            <ul>
              {item.result.answer.groups?.map((g, j) => (
                <li key={j}>
                  {g.key}: R{Math.abs(g.value).toFixed(0)}
                </li>
              ))}
            </ul>
          )}
          {item.result.answer.kind === 'list' && (
            <ul className="text-sm">
              {item.result.answer.rows?.slice(0, 10).map((row, j) => (
                <li key={j}>
                  {String(row.description)} — R{Math.abs(Number(row.amount)).toFixed(0)}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
