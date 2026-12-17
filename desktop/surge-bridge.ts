import { z } from "zod";

const eventId = z.string().regex(/^[a-zA-Z0-9:_-]{1,128}$/);
export const SurgeBridgeCommandSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("request"),
    input: z.string().trim().min(1).max(1000),
    user: z.string().trim().max(100).transform(value => value.replace(/[\x00-\x1f\x7f]/g, "").slice(0, 100)).pipe(z.string().min(1).max(100)),
    eventId: eventId.optional(),
  }),
  z.object({ type: z.literal("listen"), input: z.string().trim().min(1).max(1000), eventId: eventId.optional() }),
  z.object({ type: z.literal("listenMany"), inputs: z.array(z.string().trim().min(1).max(1000)).min(1).max(100), eventId }),
  z.object({ type: z.enum(["play", "pause", "skip", "clearListening"]) }),
  z.object({ type: z.literal("remove"), key: z.string().regex(/^(youtube|spotify):[a-zA-Z0-9_-]{6,64}$/) }),
  z.object({ type: z.literal("move"), key: z.string().regex(/^(youtube|spotify):[a-zA-Z0-9_-]{6,64}$/), direction: z.union([z.literal(-1), z.literal(1)]) }),
]);

export function isSurgeBridgeAuthorised(token: string, authorization: string | undefined, origin: string | undefined) {
  return !!token && authorization === `Bearer ${token}` && !origin;
}
