import { z } from "zod";
import { openAsBlob } from "node:fs";
import { stat } from "node:fs/promises";
import { basename, isAbsolute } from "node:path";
import { FormData } from "undici";
import type { ZapCapClient } from "../client.js";
import { TTLSchema } from "../schemas.js";

export const inputSchema = {
  path: z
    .string()
    .min(1)
    .describe(
      "Absolute path to a local video file (mp4 or mov). The MCP streams the file directly to ZapCap — bytes never enter the LLM context.",
    ),
  ttl: TTLSchema.optional().describe(
    "How long ZapCap should retain the uploaded video: 1d, 7d, or 30d. If omitted, ZapCap keeps files indefinitely and bills storage accordingly.",
  ),
} as const;

const InputSchema = z.object(inputSchema);

export function register(client: ZapCapClient) {
  return {
    name: "upload_video_from_path",
    description: [
      "Upload a video to ZapCap from a local file path. Returns a videoId you then pass to create_video_task.",
      "Path must be absolute and readable by the MCP process. The file is streamed (not buffered) to api.zapcap.ai/videos.",
      "Use this instead of upload_video_by_url when the source is on the user's machine.",
    ].join(" "),
    inputSchema,
    handler: async (
      args: z.infer<typeof InputSchema>,
      signal?: AbortSignal,
    ) => {
      const { path, ttl } = args;
      if (!isAbsolute(path)) {
        throw new Error(`path must be absolute, got: ${path}`);
      }
      const info = await stat(path);
      if (!info.isFile()) {
        throw new Error(`path is not a regular file: ${path}`);
      }

      const blob = await openAsBlob(path);
      const form = new FormData();
      form.set("file", blob, basename(path));

      const data = await client.sendForm<{
        id: string;
        status: string;
        storageId: string;
      }>("/videos", form, { query: { ttl }, signal });

      return {
        videoId: data.id,
        status: data.status,
        storageId: data.storageId,
        sizeBytes: info.size,
      };
    },
  };
}
