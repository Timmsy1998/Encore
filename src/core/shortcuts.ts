import { z } from "zod";

export const playbackActions = ["restart", "toggle", "skip"] as const;
export type PlaybackAction = typeof playbackActions[number];
export const shortcutModifiers = ["", "Ctrl+", "Shift+", "Alt+", "Ctrl+Shift+", "Ctrl+Alt+", "Alt+Shift+"];
export const functionKeys = Array.from({ length: 12 }, (_, i) => "F" + (i + 1));
const allowed = new Set(shortcutModifiers.flatMap(prefix => functionKeys.map(key => prefix + key)));
// Alt+F4 closes the focused application.
allowed.delete("Alt+F4");
export const shortcutKey = z.string().max(20).refine(key => !key || allowed.has(key));
export const ShortcutSchema = z.object({
  restart: shortcutKey,
  toggle: shortcutKey,
  skip: shortcutKey,
  mediaKeys: z.boolean(),
}).strict().refine(value => {
  const keys = playbackActions.map(action => value[action]).filter(Boolean);
  return new Set(keys).size === keys.length;
}, "Choose a different shortcut for each action.");
export type Shortcuts = z.infer<typeof ShortcutSchema>;
export const defaultShortcuts: Shortcuts = {
  restart: "Ctrl+F7", toggle: "Ctrl+F8", skip: "Ctrl+F9", mediaKeys: true,
};
