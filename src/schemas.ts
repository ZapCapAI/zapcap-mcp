import { z } from "zod";

// Used both for the"bring-your-own-transcript" payload and for transcript updates.
export const WordEntryInputSchema = z.object({
  text: z.string().min(1),
  type: z.enum(["word", "punctuation"]),
  start_time: z.number().gte(0),
  end_time: z.number().gte(0),
  emoji: z.string().optional(),
  important: z.boolean().optional(),
  fontId: z.string().uuid().optional(),
});

export const SubsOptionsSchema = z
  .object({
    emoji: z.boolean().optional(),
    emojiAnimation: z.boolean().optional(),
    emphasizeKeywords: z.boolean().optional(),
    animation: z.boolean().optional(),
    punctuation: z.boolean().optional(),
    displayWords: z.number().int().min(1).max(12).optional(),
  })
  .strict();

export const StyleOptionsSchema = z
  .object({
    top: z.number().min(0).max(80).optional(),
    fontUppercase: z.boolean().optional(),
    fontShadow: z.enum(["none", "s", "m", "l"]).optional(),
    fontSize: z.number().min(8).max(70).optional(),
    fontWeight: z.number().min(10).max(900).optional(),
    fontColor: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    stroke: z.enum(["none", "s", "m", "l"]).optional(),
    strokeColor: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    fontId: z.string().uuid().optional(),
  })
  .strict();

export const HighlightOptionsSchema = z
  .object({
    randomColourOne: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    randomColourTwo: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    randomColourThree: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
  })
  .strict();

export const RenderOptionsSchema = z
  .object({
    subsOptions: SubsOptionsSchema.optional(),
    styleOptions: StyleOptionsSchema.optional(),
    highlightOptions: HighlightOptionsSchema.optional(),
  })
  .strict();

export const ExportSettingsSchema = z
  .object({
    fps: z.number().min(12).max(120).optional(),
    quality: z.enum(["standard", "quadHD", "ultraHD"]).optional(),
    speed: z.enum(["standard", "fast", "fastest"]).optional(),
    outputMode: z.enum(["composited", "greenScreen", "transparent"]).optional(),
    outputCodec: z.enum(["prores4444", "vp9"]).optional(),
    width: z.number().int().min(16).max(3840).optional(),
    height: z.number().int().min(16).max(3840).optional(),
  })
  .strict();

export const NotificationSchema = z
  .object({
    recipient: z.string().url(),
    type: z.enum(["webhook"]),
    notificationsFor: z.array(
      z.enum(["transcript", "render", "renderProgress"]),
    ),
  })
  .strict();

export const TranscribeSettingsSchema = z
  .object({
    broll: z
      .object({
        brollPercent: z.number().min(0).max(100).optional(),
        customBrolls: z
          .array(
            z.object({
              startTime: z.number().gte(0),
              endTime: z.number().gte(0),
              url: z.string().url(),
            }),
          )
          .max(10)
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const AutoCutSettingsSchema = z
  .object({
    silenceRemoval: z.number().min(0).max(1).optional(),
    // No disfluencyRemoval: the API accepts it but the renderer never cuts
    // filler words, so it did nothing.
  })
  .strict();

export const TTLSchema = z.enum(["1d", "7d", "30d"]);
