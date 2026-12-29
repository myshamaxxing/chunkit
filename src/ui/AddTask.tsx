import { useState, type FormEvent } from 'react';
import { newTaskFromInput } from '../core/tasks';
import type { Task } from '../core/types';
import { changeTasks } from '../lib/store';

/** Takes a short title, or a whole pasted description. */
export default function AddTask({ onAdded }: { onAdded?: (task: Task) => void }) {
  const [text, setText] = useState('');

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!text.trim()) return;
    const task = newTaskFromInput(text, Date.now());
    setText('');
    await changeTasks((tasks) => [task, ...tasks]);
    onAdded?.(task);
  }

  return (
    <form className="row" onSubmit={submit}>
      <textarea
        className="input field-sizing-content max-h-40 flex-1 resize-none"
        rows={1}
        aria-label="Big task"
        placeholder="Name a big task, or paste its details"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          // Enter adds it, Shift+Enter starts a new line.
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          submit();
        }}
      />
      <button className="btn">Add</button>
    </form>
  );
}
