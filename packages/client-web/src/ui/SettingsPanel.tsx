import { LANGUAGES, type Language } from "../i18n";
import type { Settings } from "../platform";

type Props = { settings: Settings; onChange: (settings: Settings) => void; onHelp: () => void };

export function SettingsPanel({ settings, onChange, onHelp }: Props) {
  return (
    <section className="panel">
      <h2>Settings</h2>
      <label className="map-option">
        Language
        <select value={settings.language} onChange={(e) => onChange({ ...settings, language: e.target.value as Language })}>
          {LANGUAGES.map((l) => (
            <option key={l.id} value={l.id} translate="no">
              {l.name}
            </option>
          ))}
        </select>
      </label>
      <label className="map-option">
        <input type="checkbox" checked={settings.sound} onChange={(e) => onChange({ ...settings, sound: e.target.checked })} />
        Sound
      </label>
      <label className="map-option">
        <input
          type="checkbox"
          checked={settings.animations}
          onChange={(e) => onChange({ ...settings, animations: e.target.checked })}
        />
        Animations
      </label>
      <label className="map-option">
        <input type="checkbox" checked={settings.warnUnits} onChange={(e) => onChange({ ...settings, warnUnits: e.target.checked })} />
        Ask before ending the turn while units have not moved
      </label>
      <div className="new-game-row">
        <button type="button" className="secondary-button" onClick={onHelp}>
          Controls and rules
        </button>
        {settings.introDone && (
          <button type="button" className="secondary-button" onClick={() => onChange({ ...settings, introDone: false })}>
            Show first steps
          </button>
        )}
      </div>
    </section>
  );
}
