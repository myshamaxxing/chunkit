// The 80/20 button: the AI stars the tasks or chunks that matter most.
import { useState } from 'react';
import { setStars } from '@/src/core/tasks';
import { pickStars } from '@/src/lib/pickStars';
import { apiKeyItem, changeTasks } from '@/src/lib/store';
import { useStored } from '@/src/ui/hooks';

interface Props {
  what: 'tasks' | 'chunks';
  items: { id: string; title: string }[];
  goal?: string;
}

/** Nothing to choose between with fewer than three. */
export default function AskStars({ what, items, goal }: Props) {
  const apiKey = useStored(apiKeyItem);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  if (!apiKey || items.length < 3) return null;

  async function ask(key: string) {
    setLoading(true);
    setError('');
    try {
      const starred = await pickStars(key, items, goal);
      await changeTasks((t) => setStars(t, items.map((i) => i.id), starred));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button className="btn" disabled={loading} onClick={() => ask(apiKey)}>
        {loading ? 'Thinking…' : `⭐ Star the ${what} that matter most`}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
