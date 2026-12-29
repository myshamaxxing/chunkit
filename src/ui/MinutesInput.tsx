import { useState } from 'react';
import { cleanTimeLimit, MAX_TIME_LIMIT_MIN } from '../core/tasks';

interface Props {
  value: number;
  label: string;
  onChange: (min: number) => void;
}

/** Keeps what's being typed as text, so the box can be empty for a moment. */
export default function MinutesInput({ value, label, onChange }: Props) {
  const [text, setText] = useState(String(value));
  return (
    <span className="row">
      <input
        className="input w-16"
        type="number"
        min={1}
        max={MAX_TIME_LIMIT_MIN}
        aria-label={label}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (e.target.value !== '') onChange(cleanTimeLimit(Number(e.target.value)));
        }}
        onBlur={() => setText(String(value))}
      />
      <span className="muted">min</span>
    </span>
  );
}
