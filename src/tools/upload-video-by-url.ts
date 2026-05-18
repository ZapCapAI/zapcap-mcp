import { z } from "zod";
import type { ZapCapClient } from "../client.js";
import { TTLSchema } from "../schemas.js";

export const inputSchema = {
  url: z
    .string()
    .url()
    .describe(
      "Publicly-reachable URL of the source video. Mimetype must be video/mp4 or video/quicktime.",
    ),
  ttl: TTLSchema.optional().describe(
    "How long ZapCap should retain the uploaded video: 1d, 7d, or 30d. If omitted, ZapCap keeps files indefinitely and bills storage accordingly.",
  ),
} as const;

const InputSchema = z.object(inputSchema);

export function register(client: ZapCapClient) {
  return {
    name: "upload_video_by_url",
    description: [
      "Upload a video to ZapCap by URL. Returns a videoId you then pass to create_video_task.",
      "The source must be a publicly accessible video/mp4 or video/quicktime URL.",
      "For local files on the user's machine, use upload_video_from_path instead.",
    ].join(" "),
    inputSchema,
    handler: async (args: z.infer<typeof InputSchema>) => {
      const { ttl, url } = args;
      const data = await client.send<{
        id: string;
        status: string;
        storageId: string;
      }>("/videos/url", {
        method: "POST",
        body: { url },
        query: { ttl },
      });
      return {
        videoId: data.id,
        status: data.status,
        storageId: data.storageId,
      };
    },
  };
}
