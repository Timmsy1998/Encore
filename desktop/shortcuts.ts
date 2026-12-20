import type { GlobalShortcut } from "electron";
import { playbackActions, type PlaybackAction, type Shortcuts } from "../src/core/shortcuts";

const media = { restart: "MediaPreviousTrack", toggle: "MediaPlayPause", skip: "MediaNextTrack" };

export class PlaybackShortcuts {
  private active = new Map<string, PlaybackAction>();
  unavailable: string[] = [];

  constructor(
    private readonly registry: Pick<GlobalShortcut, "register" | "unregister">,
    private readonly run: (action: PlaybackAction) => void,
  ) {}

  apply(settings: Shortcuts, loading = false) {
    const next = new Map<string, PlaybackAction>();
    for (const action of playbackActions) {
      if (settings[action]) next.set(settings[action], action);
      if (settings.mediaKeys) next.set(media[action], action);
    }
    // Reserve new keys first. Existing keys can swap actions without being released.
    const added: string[] = [];
    const missing: string[] = [];
    for (const key of next.keys()) {
      if (this.active.has(key)) continue;
      let registered = false;
      try {
        registered = this.registry.register(key, () => {
          const action = this.active.get(key);
          if (action) this.run(action);
        });
      } catch {
        // Some desktops reject unsupported global keys with an exception.
      }
      if (registered) added.push(key);
      else {
        if (!loading && !this.unavailable.includes(key)) {
          for (const reserved of added) this.registry.unregister(reserved);
          throw Error(`Global shortcut unavailable: ${key}. Choose another shortcut.`);
        }
        missing.push(key);
        next.delete(key);
      }
    }
    for (const key of this.active.keys()) {
      if (!next.has(key)) this.registry.unregister(key);
    }
    this.active = next;
    this.unavailable = missing;
  }
}
