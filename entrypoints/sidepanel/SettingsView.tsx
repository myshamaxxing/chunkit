import ApiKeySettings from './ApiKeySettings';
import LensSettings from './LensSettings';

export default function SettingsView() {
  return (
    <div className="stack">
      <LensSettings />
      <ApiKeySettings />
    </div>
  );
}
