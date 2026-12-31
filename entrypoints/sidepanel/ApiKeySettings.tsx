import { useState, type FormEvent } from 'react';
import { apiKeyItem } from '@/src/lib/store';
import { useStored } from '@/src/ui/hooks';

export default function ApiKeySettings() {
  const saved = useStored(apiKeyItem);
  const [key, setKey] = useState('');

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!key.trim()) return;
    await apiKeyItem.setValue(key.trim());
    setKey('');
  }

  return (
    <form className="stack" onSubmit={save}>
      <label className="stack">
        Claude API key
        <input
          className="input"
          type="password"
          autoComplete="off"
          placeholder={saved ? 'Saved. Paste a new one to replace it' : 'sk-ant-…'}
          value={key}
          onChange={(e) => setKey(e.target.value)}
        />
      </label>
      <p className="muted">
        Used to find tasks in text you import, and to suggest chunks. It’s stored unencrypted in this
        browser and sent only to Anthropic. The text you import goes with it, and when you ask for
        chunks, so do the task’s name,
        details and chunks. Quest mode sends the name of what you flagged.
        Asking for stars, or to sort tasks by kind, sends the names
        of the tasks or chunks involved. Your times never leave this browser.
      </p>
      <div className="row">
        <button className="btn">Save</button>
        {saved && (
          <button className="btn" type="button" onClick={() => apiKeyItem.setValue('')}>Remove key</button>
        )}
      </div>
    </form>
  );
}
