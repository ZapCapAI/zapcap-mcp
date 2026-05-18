import { z } from "zod";
import type { ZapCapClient } from "../client.js";
import type { VideoTaskResponse } from "./get-video-task.js";

export const inputSchema = {
  videoId: z.string().uuid(),
  taskId: z.string().uuid(),
  waitFor: z
    .enum(["completed", "transcriptionCompleted"])
    .optional()
    .describe(
      "Terminal state to wait for. Default 'completed' waits for the rendered video to be ready. " +
        "Use 'transcriptionCompleted' when fanning out: wait for transcription to finish on the first task, " +
        "then create N render tasks that reuse it via transcriptTaskId.",
    ),
  timeoutSeconds: z
    .number()
    .int()
    .min(5)
    .max(1800)
    .optional()
    .describe("Max seconds to poll before giving up. Default 600 (10 min)."),
  pollIntervalSeconds: z
    .number()
    .min(1)
    .max(60)
    .optional()
    .describe(
      "Initial poll interval. Doubles on each tick up to 15s cap. Default 2.",
    ),
} as const;

const InputSchema = z.object(inputSchema);

const TERMINAL_STATES = new Set(["completed", "failed"]);

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("aborted"));
      return;
    }
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(new Error("aborted"));
      },
      { once: true },
    );
  });

export function register(client: ZapCapClient) {
  return {
    name: "wait_for_task",
    description: [
      "Poll a ZapCap task until it reaches a terminal state (completed/failed) or the chosen waitFor target.",
      "Uses exponential backoff (2s -> 15s cap). Default timeout is 10 minutes.",
      "Returns the final task payload — downloadUrl is set when status='completed'.",
      "For fan-out flows, call this with waitFor='transcriptionCompleted' on the first task,",
      "then dispatch the render tasks via create_video_task using transcriptTaskId.",
    ].join(" "),
    inputSchema,
    handler: async (
      args: z.infer<typeof InputSchema>,
      signal?: AbortSignal,
    ) => {
      const {
        videoId,
        taskId,
        waitFor = "completed",
        timeoutSeconds = 600,
        pollIntervalSeconds = 2,
      } = args;

      const deadline = Date.now() + timeoutSeconds * 1000;
      let interval = pollIntervalSeconds * 1000;
      const maxInterval = 15_000;

      while (true) {
        const task = await client.send<VideoTaskResponse>(
          `/videos/${encodeURIComponent(videoId)}/task/${encodeURIComponent(taskId)}`,
        );

        if (task.status === "failed") {
          return {
            ...task,
            done: true,
            reason: "failed",
          };
        }
        if (task.status === waitFor) {
          return { ...task, done: true, reason: "target_reached" };
        }
        // If caller asked to wait for transcription but task is already
        // past that point (e.g. completed), treat that as success too.
        if (
          waitFor === "transcriptionCompleted" &&
          TERMINAL_STATES.has(task.status)
        ) {
          return { ...task, done: true, reason: "target_reached" };
        }

        if (Date.now() >= deadline) {
          return {
            ...task,
            done: false,
            reason: "timeout",
            message: `Task did not reach '${waitFor}' within ${timeoutSeconds}s — current status: ${task.status}. Call wait_for_task again with the same taskId to keep polling.`,
          };
        }

        await sleep(Math.min(interval, deadline - Date.now()), signal);
        interval = Math.min(interval * 2, maxInterval);
      }
    },
  };
}
