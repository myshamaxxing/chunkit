// A button that asks the AI something. Hidden without an API key.
import { useState } from 'react';
import { apiKeyItem } from '@/src/lib/store';
import { useStored } from '@/src/ui/hooks';

interface Props {
  label: string;
  /** Asks, and saves the answer. An error's message is shown. */
  ask: (apiKey: string) => Promise<void>;
}

export default function AskAi({ label, ask }: Props) {
  const apiKey = useStored(apiKeyItem);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  if (!apiKey) return null;

  async function run(key: string) {
    setLoading(true);
    setError('');
    try {
      await ask(key);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button className="btn" disabled={loading} onClick={() => run(apiKey)}>
        {loading ? 'Thinking…' : label}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
