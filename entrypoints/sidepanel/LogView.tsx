// Estimated vs. actual time for finished chunks.
import { buildLog, formatClock, timeRatio } from '@/src/core/log';
import type { Task } from '@/src/core/types';

export default function LogView({ tasks }: { tasks: Task[] }) {
  const log = buildLog(tasks);
  const ratio = timeRatio(log);
  if (ratio === null) return <p className="muted">Time a chunk and mark it done to see it here.</p>;

  return (
    <section className="stack">
      <p>On average, things take you {ratio.toFixed(1)}× your estimate.</p>
      <table className="w-full text-left text-sm">
        <thead>
          <tr><th>Chunk</th><th>Estimated</th><th>Actual</th></tr>
        </thead>
        <tbody>
          {log.map((e) => (
            <tr key={e.chunkId} className="border-t">
              <td>{e.chunkTitle}<span className="muted block">{e.taskTitle}</span></td>
              <td>{formatClock(e.estimateMs)}</td>
              <td>{formatClock(e.actualMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
