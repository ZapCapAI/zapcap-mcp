import { z } from "zod";
import type { ZapCapClient } from "../client.js";
import {
  AutoCutSettingsSchema,
  ExportSettingsSchema,
  NotificationSchema,
  RenderOptionsSchema,
  TTLSchema,
  TranscribeSettingsSchema,
  WordEntryInputSchema,
} from "../schemas.js";

export const inputSchema = {
  videoId: z
    .string()
    .uuid()
    .describe("videoId returned by upload_video_by_url."),
  templateId: z
    .string()
    .uuid()
    .describe(
      "Template id from list_templates. Call list_templates first if you don't have one.",
    ),
  language: z
    .string()
    .optional()
    .describe(
      "ISO language code of the source audio (e.g. 'en', 'es', 'fr'). If omitted, ZapCap auto-detects.",
    ),
  translateTo: z
    .string()
    .optional()
    .describe(
      "Target language to translate the transcript into (e.g. 'es', 'fr', 'de', 'ja'). Used for multi-language fan-out.",
    ),
  transcriptTaskId: z
    .string()
    .uuid()
    .optional()
    .describe(
      "KEY FOR FAN-OUT: pass an existing taskId here to reuse its transcript instead of re-transcribing. " +
        "Pattern: create one task to transcribe (await wait_for_task), then create N more tasks " +
        "with transcriptTaskId set to the first task's id — one per target language or per template. " +
        "Re-transcribing the same video N times wastes credits and time.",
    ),
  autoApprove: z
    .boolean()
    .optional()
    .describe(
      "When true (recommended for agentic flows), the transcript is auto-approved and rendering starts immediately. " +
        "When false, the task pauses after transcription and waits for approve_transcript.",
    ),
  renderOptions: RenderOptionsSchema.optional().describe(
    "Override subtitle appearance: subsOptions, styleOptions, highlightOptions.",
  ),
  transcribeSettings: TranscribeSettingsSchema.optional().describe(
    "Transcription-time options like b-roll insertion.",
  ),
  exportSettings: ExportSettingsSchema.optional().describe(
    "Export FPS, quality (standard/quadHD/ultraHD), speed, outputMode, outputCodec, width/height.",
  ),
  notification: NotificationSchema.optional().describe(
    "Optional webhook to receive task status updates. Use notificationsFor values: transcript, render, renderProgress. Most agentic flows just poll with wait_for_task instead.",
  ),
  transcript: z
    .array(WordEntryInputSchema)
    .optional()
    .describe(
      "Bring-your-own-transcript. If provided, ZapCap skips transcription and uses this word-level transcript directly.",
    ),
  autoCutSettings: AutoCutSettingsSchema.optional(),
  dictionary: z
    .array(z.string().min(1))
    .max(200)
    .optional()
    .describe(
      "Domain-specific words/phrases (brand names, product names) to bias the transcription model toward.",
    ),
  ttl: TTLSchema.optional().describe(
    "How long ZapCap should retain generated artifacts: 1d, 7d, or 30d. If omitted, ZapCap keeps files indefinitely and bills storage accordingly.",
  ),
} as const;

const InputSchema = z.object(inputSchema);

export function register(client: ZapCapClient) {
  return {
    name: "create_video_task",
    description: [
      "Create a captioning/render task for a previously-uploaded video. Returns a taskId; poll with get_video_task or wait_for_task.",
      "FAN-OUT: to caption the same video into N languages or N templates, run ONE task first, await it,",
      "then create N more tasks with transcriptTaskId set to the first task's id — this avoids re-transcribing.",
      "Set autoApprove=true for fully agentic flows so rendering starts without a manual approval step.",
    ].join(" "),
    inputSchema,
    handler: async (args: z.infer<typeof InputSchema>) => {
      const { videoId, ttl, ...body } = args;
      const data = await client.send<{ taskId: string }>(
        `/videos/${encodeURIComponent(videoId)}/task`,
        {
          method: "POST",
          body,
          query: { ttl },
        },
      );
      return { taskId: data.taskId, videoId };
    },
  };
}
