import { describe, expect, it } from "vitest";
import { isSurgeBridgeAuthorised, SurgeBridgeCommandSchema } from "../desktop/surge-bridge";

describe("Surge loopback bridge", () => {
  it("requires the exact bearer key and rejects browser origins", () => {
    expect(isSurgeBridgeAuthorised("a".repeat(64), `Bearer ${"a".repeat(64)}`, undefined)).toBe(true);
    expect(isSurgeBridgeAuthorised("a".repeat(64), `Bearer ${"b".repeat(64)}`, undefined)).toBe(false);
    expect(isSurgeBridgeAuthorised("a".repeat(64), `Bearer ${"a".repeat(64)}`, "http://localhost")).toBe(false);
    expect(isSurgeBridgeAuthorised("", "Bearer ", undefined)).toBe(false);
  });

  it("validates bounded music commands and sanitises requesters", () => {
    const request = SurgeBridgeCommandSchema.parse({
      type: "request",
      input: " https://open.spotify.com/track/1234567890123456789012 ",
      user: " viewer\u0000name ",
      eventId: "event-123",
    });
    expect(request).toMatchObject({ user: "viewername", eventId: "event-123" });
    expect(SurgeBridgeCommandSchema.safeParse({ type: "request", input: "x", user: "\u0000" }).success).toBe(false);
    expect(SurgeBridgeCommandSchema.safeParse({ type: "listenMany", inputs: Array(101).fill("x"), eventId: "event" }).success).toBe(false);
    expect(SurgeBridgeCommandSchema.safeParse({ type: "move", key: "spotify:123456", direction: 2 }).success).toBe(false);
    expect(SurgeBridgeCommandSchema.safeParse({ type: "remove", key: "file:../../secret" }).success).toBe(false);
  });
});
