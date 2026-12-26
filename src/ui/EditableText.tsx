// Text that turns into an input when double-clicked (or Enter is pressed on it).
// Enter or clicking away saves, Escape cancels. In multiline text, Enter adds a line.
import { useRef, useState, type KeyboardEvent } from 'react';

interface Props {
  value: string;
  /** What this is, for screen readers. */
  label: string;
  onSave: (value: string) => void;
  type?: 'text' | 'number' | 'multiline';
}

export default function EditableText({ value, label, onSave, type = 'text' }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelled = useRef(false);

  function start() {
    cancelled.current = false;
    setDraft(value);
  }

  function finish() {
    const clean = draft?.trim();
    // Left empty: keep the old text rather than saving a blank.
    if (!cancelled.current && clean && clean !== value) onSave(clean);
    setDraft(null);
  }

  if (draft === null) {
    return (
      <span
        className="editable"
        role="button"
        tabIndex={0}
        title="Double-click to edit"
        aria-label={`${label}: ${value}. Edit`}
        onDoubleClick={start}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          start();
        }}
      >
        {value}
      </span>
    );
  }

  const shared = {
    'aria-label': label,
    autoFocus: true,
    value: draft,
    onBlur: finish,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.nativeEvent.isComposing) return;
      if (e.key === 'Escape') cancelled.current = true;
      if (e.key === 'Escape' || (e.key === 'Enter' && type !== 'multiline')) e.currentTarget.blur();
    },
  };
  return type === 'multiline' ? (
    <textarea className="input w-full" rows={10} {...shared} onChange={(e) => setDraft(e.target.value)} />
  ) : (
    <input
      className={type === 'number' ? 'input w-16' : 'input w-full'}
      type={type}
      {...shared}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.target.select()}
    />
  );
}
