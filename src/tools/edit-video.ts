import { z } from "zod";
import type { ZapCapClient } from "../client.js";
import {
  SubsOptionsSchema,
  HighlightOptionsSchema,
  TTLSchema,
} from "../schemas.js";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

// Mirrors the API's EditChangesSchema (magicsub-api edit-plan.ts): only the
// settings an edit can change. Absolute values, not "a bit higher".
export const EditChangesSchema = z
  .object({
    templateId: z
      .string()
      .uuid()
      .optional()
      .describe("Switch to another caption style from list_templates."),
    renderOptions: z
      .object({
        subsOptions: SubsOptionsSchema.optional(),
        styleOptions: z
          .object({
            top: z
              .number()
              .min(0)
              .max(80)
              .optional()
              .describe("Caption position, % from the top; smaller is higher."),
            fontSize: z.number().min(8).max(70).optional(),
            fontColor: hex.optional(),
            fontUppercase: z.boolean().optional(),
            strokeColor: hex.optional(),
          })
          .strict()
          .optional(),
        highlightOptions: HighlightOptionsSchema.optional(),
      })
      .strict()
      .optional(),
    transcribeSettings: z
      .object({
        broll: z
          .object({
            brollPercent: z
              .number()
              .min(0)
              .max(100)
              .describe("Share of the video with b-roll; 0 removes it."),
          })
          .strict(),
      })
      .strict()
      .optional(),
    autoCutSettings: z
      .object({
        silenceRemoval: z
          .number()
          .min(0)
          .max(1)
          .optional()
          .describe("How much silence to cut, 0 (none) to 1."),
      })
      .strict()
      .optional(),
    translateTo: z
      .string()
      .optional()
      .describe("Caption language code, e.g. 'es'."),
    exportSettings: z
      .object({
        aspectRatio: z
          .enum(["original", "9:16", "4:5", "1:1", "16:9"])
          .optional(),
        fit: z
          .enum(["cover", "contain"])
          .optional()
          .describe("cover crops to fill the frame; contain shows all of it."),
        fitPosition: z
          .number()
          .min(0)
          .max(100)
          .optional()
          .describe("With cover: which part stays in frame, 0-100."),
      })
      .strict()
      .optional(),
  })
  .strict();

export const inputSchema = {
  videoId: z.string().uuid(),
  taskId: z
    .string()
    .uuid()
    .describe("A finished (completed) caption task of this video."),
  changes: EditChangesSchema.optional().describe(
    "The settings to change, as absolute values. Omit with dryRun=true to read the current settings.",
  ),
  dryRun: z
    .boolean()
    .optional()
    .describe(
      "true: nothing is rendered or charged; returns the current settings and, with changes, what would change.",
    ),
  ttl: TTLSchema.optional(),
} as const;

const InputSchema = z.object(inputSchema);

export interface EditVideoResponse {
  dryRun?: boolean;
  taskId?: string;
  summary?: string[];
  diff?: { path: string; from: unknown; to: unknown }[];
  current?: Record<string, unknown>;
  [k: string]: unknown;
}

export function register(client: ZapCapClient) {
  return {
    name: "edit_video",
    description: [
      "Change a finished video's look and render it again from the same transcript: caption style, position, size, colours,",
      "b-roll, silence cuts, caption language or aspect ratio. Makes a NEW task (one render charge, no new transcription);",
      "the original stays as it is. Workflow: call with dryRun=true and no changes to read `current` (free), pick absolute",
      "values, optionally dry-run the changes to see the diff, then call without dryRun and wait_for_task on the returned taskId.",
      "Edits chain: edit the new task to change it again.",
    ].join(" "),
    inputSchema,
    handler: async (args: z.infer<typeof InputSchema>) => {
      const { videoId, taskId, changes, dryRun, ttl } = args;
      if (!dryRun && (!changes || Object.keys(changes).length === 0)) {
        throw new Error(
          "Nothing to change. Call edit_video with dryRun=true to read the current settings, then pass the changes.",
        );
      }
      const data = await client.send<EditVideoResponse>(
        `/videos/${encodeURIComponent(videoId)}/tasks/${encodeURIComponent(taskId)}/edit`,
        {
          method: "POST",
          body: { changes: changes ?? {}, dryRun: dryRun ?? false },
          query: { ttl },
        },
      );
      return { videoId, ...data };
    },
  };
}
