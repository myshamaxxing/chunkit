// Adds tasks: one typed line goes straight on the list. Longer text, pasted or from a file, is
// saved for the side panel, where the user picks which of its tasks to keep.
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { MAX_IMPORT_CHARS, isTitle, newImport } from '../core/imports';
import { newTask } from '../core/tasks';
import { changeImports, changeTasks } from '../lib/store';

interface Props {
  onAdded?: (what: 'task' | 'import') => void;
  /** Only in the side panel: choosing a file closes the popup. */
  withFile?: boolean;
}

export default function AddTask({ onAdded, withFile = false }: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  /** True if it was short enough to save. */
  async function importText(content: string): Promise<boolean> {
    if (content.length > MAX_IMPORT_CHARS) {
      setError(`That’s too long. Keep it under ${MAX_IMPORT_CHARS.toLocaleString()} characters.`);
      return false;
    }
    await changeImports((imports) => [...imports, newImport(content)]);
    onAdded?.('import');
    return true;
  }

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    setError('');
    setText(''); // before saving, so a second Enter can't add it twice
    if (isTitle(clean)) {
      await changeTasks((tasks) => [newTask(clean, Date.now()), ...tasks]);
      onAdded?.('task');
    } else if (!(await importText(clean))) {
      setText(text);
    }
  }

  async function readFile(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setError('');
    const content = await file.text();
    input.value = ''; // so the same file can be chosen again
    // Other kinds of files hold characters that text never does.
    if (!/\.txt$/i.test(file.name) || content.includes('\0')) return setError('Choose a .txt file.');
    if (!content.trim()) return setError('That file is empty.');
    await importText(content);
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div className="row">
        <textarea
          className="input field-sizing-content max-h-40 flex-1 resize-none"
          rows={1}
          aria-label="Task"
          placeholder="Add a task, or paste a list or notes"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter adds it, Shift+Enter starts a new line.
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            submit();
          }}
        />
        {withFile && (
          <>
            <button
              className="btn"
              type="button"
              title="Upload a .txt file"
              aria-label="Upload a .txt file"
              onClick={() => fileInput.current?.click()}
            >
              📄
            </button>
            <input ref={fileInput} hidden type="file" accept=".txt,text/plain" onChange={readFile} />
          </>
        )}
        <button className="btn">Add</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
