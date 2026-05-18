import { z } from "zod";
import type { ZapCapClient } from "../client.js";

export const inputSchema = {
  videoId: z.string().uuid(),
  taskId: z.string().uuid(),
} as const;

const InputSchema = z.object(inputSchema);

export function register(client: ZapCapClient) {
  return {
    name: "approve_transcript",
    description: [
      "Approve the transcript on a task and unblock the render step.",
      "Only required for tasks created with autoApprove=false. For most agentic flows, pass autoApprove=true on create_video_task and skip this step.",
    ].join(" "),
    inputSchema,
    handler: async (args: z.infer<typeof InputSchema>) => {
      const { videoId, taskId } = args;
      await client.send(
        `/videos/${encodeURIComponent(videoId)}/task/${encodeURIComponent(taskId)}/approve-transcript`,
        { method: "POST" },
      );
      return { approved: true };
    },
  };
}
