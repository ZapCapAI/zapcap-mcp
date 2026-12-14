#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { loadConfig } from "./config.js";
import { ZapCapApiError, ZapCapClient } from "./client.js";

import { register as registerUploadVideoByUrl } from "./tools/upload-video-by-url.js";
import { register as registerUploadVideoFromPath } from "./tools/upload-video-from-path.js";
import { register as registerListTemplates } from "./tools/list-templates.js";
import { register as registerGetUserBalance } from "./tools/get-user-balance.js";
import { register as registerCreateVideoTask } from "./tools/create-video-task.js";
import { register as registerGetVideoTask } from "./tools/get-video-task.js";
import { register as registerWaitForTask } from "./tools/wait-for-task.js";
import { register as registerUpdateTranscript } from "./tools/update-transcript.js";
import { register as registerApproveTranscript } from "./tools/approve-transcript.js";
import { register as registerEditVideo } from "./tools/edit-video.js";

interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  handler: (args: any, signal?: AbortSignal) => Promise<unknown>;
}

function toCallToolResult(value: unknown) {
  const text =
    typeof value === "string" ? value : JSON.stringify(value, null, 2);
  return {
    content: [{ type: "text" as const, text }],
    structuredContent:
      value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : { result: value },
  };
}

function toErrorResult(err: unknown) {
  const text =
    err instanceof ZapCapApiError
      ? `ZapCap API error (${err.status}): ${err.statusText}\n${JSON.stringify(err.body, null, 2)}`
      : err instanceof Error
        ? err.message
        : String(err);
  return {
    content: [{ type: "text" as const, text }],
    isError: true,
  };
}

async function main() {
  const config = loadConfig();
  const client = new ZapCapClient(config);

  const server = new McpServer(
    { name: "zapcap-mcp", version: "0.2.0" },
    {
      instructions: [
        "ZapCap MCP server. Use these tools to caption, translate and render videos via the ZapCap API.",
        "",
        "Typical end-to-end flow:",
        "  1. upload_video_by_url(url)  OR  upload_video_from_path(absolutePath) -> videoId",
        "  2. list_templates() -> pick a templateId",
        "  3. create_video_task(videoId, templateId, autoApprove=true, ...) -> taskId",
        "  4. wait_for_task(videoId, taskId) -> downloadUrl",
        "",
        "Change a finished video (style, position, size, colours, b-roll, language, aspect ratio) without re-transcribing:",
        "  edit_video(videoId, taskId, dryRun=true) -> current settings (free), then edit_video(..., changes) -> new taskId -> wait_for_task.",
        "",
        "Fan-out flow (caption one video in N languages or N templates) — IMPORTANT, avoids re-transcription:",
        "  1. create_video_task(videoId, templateId, language=source) -> taskA",
        "  2. wait_for_task(taskA, waitFor='transcriptionCompleted')",
        "  3. For each target: create_video_task(videoId, templateId, transcriptTaskId=taskA.taskId, translateTo=lang, autoApprove=true)",
        "  4. wait_for_task on each in parallel.",
      ].join("\n"),
    },
  );

  const tools: ToolDefinition[] = [
    registerUploadVideoByUrl(client),
    registerUploadVideoFromPath(client),
    registerListTemplates(client),
    registerGetUserBalance(client),
    registerCreateVideoTask(client),
    registerGetVideoTask(client),
    registerWaitForTask(client),
    registerUpdateTranscript(client),
    registerApproveTranscript(client),
    registerEditVideo(client),
  ];

  for (const tool of tools) {
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.inputSchema as any,
      },
      async (args: unknown, extra: { signal?: AbortSignal }) => {
        try {
          const result = await tool.handler(args, extra?.signal);
          return toCallToolResult(result);
        } catch (err) {
          return toErrorResult(err);
        }
      },
    );
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);

  // McpServer handles SIGINT/SIGTERM itself via the transport, but
  // log a friendly message on uncaught exit paths.
  process.on("uncaughtException", (err) => {
    process.stderr.write(`[zapcap-mcp] uncaught: ${err?.stack ?? err}\n`);
    process.exit(1);
  });
}

main().catch((err) => {
  process.stderr.write(`[zapcap-mcp] fatal: ${err?.stack ?? err}\n`);
  process.exit(1);
});
