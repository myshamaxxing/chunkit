import { useState, type FormEvent } from 'react';
import { newTask } from '../core/tasks';
import { changeTasks } from '../lib/store';

export default function AddTask({ onAdded }: { onAdded?: (taskId: string) => void }) {
  const [title, setTitle] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    const task = newTask(clean, Date.now());
    setTitle('');
    await changeTasks((tasks) => [task, ...tasks]);
    onAdded?.(task.id);
  }

  return (
    <form className="row" onSubmit={submit}>
      <input
        className="input flex-1"
        aria-label="Big task"
        placeholder="What’s the big task?"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <button className="btn">Add</button>
    </form>
  );
}
