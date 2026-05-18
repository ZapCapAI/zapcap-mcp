import { z } from "zod";
import type { ZapCapClient } from "../client.js";
import { WordEntryInputSchema } from "../schemas.js";

export const inputSchema = {
  videoId: z.string().uuid(),
  taskId: z.string().uuid(),
  entries: z
    .array(WordEntryInputSchema)
    .min(1)
    .describe(
      "Word-level transcript entries replacing the current transcript. Entries must be time-sorted and non-overlapping.",
    ),
} as const;

const InputSchema = z.object(inputSchema);

export function register(client: ZapCapClient) {
  return {
    name: "update_transcript",
    description: [
      "Replace the transcript on a task whose transcription has finished but is not yet approved.",
      "Useful when the user wants to correct spelling or add emojis before the render step.",
      "After updating, call approve_transcript to unblock rendering (unless the task was created with autoApprove=true).",
    ].join(" "),
    inputSchema,
    handler: async (args: z.infer<typeof InputSchema>) => {
      const { videoId, taskId, entries } = args;
      const updated = await client.send<unknown[]>(
        `/videos/${encodeURIComponent(videoId)}/task/${encodeURIComponent(taskId)}/transcript`,
        { method: "PUT", body: entries },
      );
      return { transcript: updated };
    },
  };
}
