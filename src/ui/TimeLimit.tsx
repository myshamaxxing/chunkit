// A chunk's time limit. Can be changed until the chunk is done.
import { cleanTimeLimit, editChunk } from '../core/tasks';
import type { Chunk } from '../core/types';
import { changeTasks } from '../lib/store';
import EditableText from './EditableText';

export default function TimeLimit({ chunk }: { chunk: Chunk }) {
  return (
    <>
      Time limit:{' '}
      {chunk.doneAt !== null ? (
        chunk.timeLimitMin
      ) : (
        <EditableText
          type="number"
          label="Time limit"
          value={String(chunk.timeLimitMin)}
          onSave={(min) =>
            changeTasks((t) => editChunk(t, chunk.id, { timeLimitMin: cleanTimeLimit(Number(min)) }, Date.now()))
          }
        />
      )}{' '}
      min
    </>
  );
}
