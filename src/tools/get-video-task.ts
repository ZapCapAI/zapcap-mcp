import { z } from "zod";
import type { ZapCapClient } from "../client.js";

export const inputSchema = {
  videoId: z.string().uuid(),
  taskId: z.string().uuid(),
} as const;

const InputSchema = z.object(inputSchema);

export interface VideoTaskResponse {
  id: string;
  status:
    | "pending"
    | "transcribing"
    | "transcriptionCompleted"
    | "rendering"
    | "completed"
    | "failed";
  transcript: string | null;
  downloadUrl: string | null;
  storageIds: {
    original: string | null;
    transcript: string | null;
    render: string | null;
  } | null;
  transcriptApproved?: boolean;
  brolls: unknown[] | null;
  error?: string;
}

export function register(client: ZapCapClient) {
  return {
    name: "get_video_task",
    description: [
      "One-shot status check for a video task. Returns status, downloadUrl (when completed),",
      "transcript URL (valid 1 hour), and error details (if failed).",
      "For longer waits prefer wait_for_task — it polls with backoff so the LLM stays out of the poll loop.",
    ].join(" "),
    inputSchema,
    handler: async (args: z.infer<typeof InputSchema>) => {
      const { videoId, taskId } = args;
      return await client.send<VideoTaskResponse>(
        `/videos/${encodeURIComponent(videoId)}/task/${encodeURIComponent(taskId)}`,
      );
    },
  };
}
