import { z } from "zod";
import type { ZapCapClient } from "../client.js";

export const inputSchema = {} as const;

interface TemplateDto {
  id: string;
  name?: string;
  categories: string[];
  previewUrl: string;
  previews: { previewMp4: string; previewGif: string };
}

export function register(client: ZapCapClient) {
  return {
    name: "list_templates",
    description: [
      "List every ZapCap caption template available to the account.",
      "Each template returns id, name, categories (animated/highlighted/basic) and preview URLs.",
      "Call this once per session — templates change. Use the returned id as templateId on create_video_task.",
    ].join(" "),
    inputSchema,
    handler: async (_args: Record<string, never>) => {
      const templates = await client.send<TemplateDto[]>("/templates");
      return { templates };
    },
  };
}
