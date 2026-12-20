import { useState } from "react";
import { Button } from "./components/ui/button";
import type { Command, Snapshot } from "./core/contracts";
import { defaultShortcuts, functionKeys, playbackActions, ShortcutSchema, shortcutKey, shortcutModifiers, type Shortcuts } from "./core/shortcuts";

const labels = { restart: "Restart track", toggle: "Play or pause", skip: "Skip track" };
const choices = shortcutModifiers.map(prefix => (
  <optgroup key={prefix} label={prefix ? prefix.slice(0, -1) : "Function keys"}>
    {functionKeys.map(key => prefix + key).filter(key => shortcutKey.safeParse(key).success)
      .map(key => <option key={key} value={key}>{key}</option>)}
  </optgroup>
));

export function ShortcutSettings({ state, busy, send }: {
  state: Snapshot;
  busy: boolean;
  send: (command: Command) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<Shortcuts | null>(null);
  const value = draft ?? state.settings.shortcuts;
  const unavailable = state.unavailableShortcuts ?? [];
  const valid = ShortcutSchema.safeParse(value).success;
  async function save() {
    if (await send({ type: "settings", settings: { shortcuts: value } })) setDraft(null);
  }
  return (
    <section className="section shortcuts" aria-label="Playback shortcuts">
      <h2>Playback shortcuts</h2>
      <p className="muted">Global shortcuts work even when Encore is minimised. Other apps may lose access to these keys.</p>
      <div className="form-grid">
        {playbackActions.map(action => (
          <label className="field" key={action}>
            {labels[action]}
            <select disabled={busy} value={value[action]} onChange={event => setDraft({ ...value, [action]: event.target.value })}>
              <option value="">Off</option>
              {choices}
            </select>
          </label>
        ))}
      </div>
      <label className="toggle-label">
        <input type="checkbox" checked={value.mediaKeys} disabled={busy}
          onChange={event => setDraft({ ...value, mediaKeys: event.target.checked })} />
        Use keyboard media keys
      </label>
      {!valid && <p role="alert">Choose a different shortcut for each action.</p>}
      {unavailable.length > 0 && <p role="alert">Unavailable shortcuts: {unavailable.join(", ")}. Change them or save again to retry.</p>}
      <div className="actions">
        <Button disabled={busy || !valid || (!draft && !unavailable.length)} onClick={save}>Save shortcuts</Button>
        <Button variant="secondary" disabled={busy} onClick={() => setDraft(defaultShortcuts)}>Restore defaults</Button>
        {draft && <Button variant="ghost" disabled={busy} onClick={() => setDraft(null)}>Cancel</Button>}
      </div>
    </section>
  );
}
