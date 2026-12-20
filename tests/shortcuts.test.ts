import { expect, it, vi } from "vitest";
import { PlaybackShortcuts } from "../desktop/shortcuts";
import { CommandSchema, SettingsSchema } from "../src/core/contracts";
import { defaultShortcuts } from "../src/core/shortcuts";

function fixture() {
  const registered = new Map<string, () => void>();
  const blocked = new Set<string>();
  const run = vi.fn();
  const manager = new PlaybackShortcuts({
    register(key, callback) {
      if (blocked.has(key) || registered.has(key)) return false;
      registered.set(key, callback);
      return true;
    },
    unregister(key) { registered.delete(key); },
  }, run);
  return { manager, blocked, registered, run };
}

it("defaults old settings and validates shortcuts on import and IPC", () => {
  expect(SettingsSchema.parse({}).shortcuts).toEqual(defaultShortcuts);
  for (const skip of ["Ctrl+F7", "Alt+F4", "A", "Ctrl+F99", ""]) {
    const settings = { shortcuts: { ...defaultShortcuts, skip } };
    expect(SettingsSchema.safeParse(settings).success).toBe(skip === "");
    expect(CommandSchema.safeParse({ type: "settings", settings }).success).toBe(skip === "");
  }
});

it("swaps global keys in place and releases disabled bindings", () => {
  const { manager, registered, run } = fixture();
  manager.apply(defaultShortcuts);
  registered.get("MediaNextTrack")!();
  expect(run).toHaveBeenLastCalledWith("skip");
  manager.apply({ restart: "Ctrl+F9", skip: "Ctrl+F7", toggle: "", mediaKeys: false });
  expect([...registered.keys()]).toEqual(["Ctrl+F7", "Ctrl+F9"]);
  registered.get("Ctrl+F7")!();
  expect(run).toHaveBeenLastCalledWith("skip");
  registered.get("Ctrl+F9")!();
  expect(run).toHaveBeenLastCalledWith("restart");
});

it("rolls back a conflicting edit and retries unavailable startup keys", () => {
  const { manager, registered, blocked } = fixture();
  blocked.add("MediaPlayPause");
  manager.apply(defaultShortcuts, true);
  expect(manager.unavailable).toEqual(["MediaPlayPause"]);
  const before = new Map(registered);
  blocked.add("F4");
  expect(() => manager.apply({ ...defaultShortcuts, restart: "F2", skip: "F4" })).toThrow("F4");
  expect(registered).toEqual(before);
  blocked.clear();
  manager.apply(defaultShortcuts);
  expect(manager.unavailable).toEqual([]);
  expect(registered.size).toBe(6);
});
