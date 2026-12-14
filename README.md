# zapcap-mcp

Model Context Protocol server for the [ZapCap](https://zapcap.ai) video captioning API.
Gives AI agents (Claude Desktop, Cursor, Claude Code, any MCP host) zero-code access to
ZapCap: upload a video, caption it, translate it, render it in any template.

## What you can do

Ask your agent things like:

- _"Caption this video in Spanish, French and German using the default template."_
- _"Render this video in 5 different ZapCap templates so I can compare."_
- _"Transcribe this URL and fix the brand name spellings in the transcript before rendering."_
- _"How much ZapCap credit do I have left?"_

The MCP exposes ZapCap's API as primitives. The LLM composes the workflow.

## Hosted connector (nothing to install)

ZapCap also runs a hosted MCP server at `https://platform.zapcap.ai/mcp`. Add that URL to
Claude, ChatGPT, Cursor, VS Code or Claude Code and sign in with your ZapCap account, so
there is no API key to paste. It adds dubbing (`dub_video`), short clips from a long video
(`make_clips`) and an upload page for files on your device (`create_upload_link`).

[![Add to VS Code](https://img.shields.io/badge/VS_Code-Add_ZapCap-0098FF?style=flat-square&logo=visualstudiocode&logoColor=white)](https://vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522zapcap%2522%252C%2522type%2522%253A%2522http%2522%252C%2522url%2522%253A%2522https%253A%252F%252Fplatform.zapcap.ai%252Fmcp%2522%257D)
[![Add to Cursor](https://cursor.com/deeplink/mcp-install-dark.svg)](https://cursor.com/install-mcp?name=zapcap&config=eyJ1cmwiOiJodHRwczovL3BsYXRmb3JtLnphcGNhcC5haS9tY3AifQ%3D%3D)

```bash
claude mcp add --transport http zapcap https://platform.zapcap.ai/mcp
```

Setup for each assistant: [AI assistants guide](https://platform.zapcap.ai/docs/guides/ai-assistants/).
The server is listed in the official MCP Registry as `ai.zapcap/zapcap`.

### Claude Code plugin

This repository is also a Claude Code plugin marketplace. The `zapcap` plugin adds the
hosted connector (the edition without dubbing and edits, `https://platform.zapcap.ai/mcp/directory`)
together with a `videos` skill that tells Claude the order of the calls, how to reuse one
transcript for several languages, styles or clips, and what each job costs, and an
`api-integration` skill for when Claude writes code that calls the ZapCap REST API.

```bash
claude plugin marketplace add ZapCapAI/zapcap-mcp
claude plugin install zapcap@zapcap
```

Then run `/mcp`, pick the ZapCap server and sign in. See [plugins/zapcap](plugins/zapcap/README.md).

Use this package instead when you want to run the server yourself, send a file by its local
path (`upload_video_from_path`), or your MCP host only starts local (stdio) servers.

## Configure

API access comes with ZapCap's Pro, Agency+ and Scale plans, and videos are charged to your
API credit ([prices](https://platform.zapcap.ai/docs/billing/)).
Copy your API key from [platform.zapcap.ai/dashboard/api-key](https://platform.zapcap.ai/dashboard/api-key).
Requires Node.js >= 20. The package is invoked via `npx`, so no global install is needed.

### Claude Code

```bash
claude mcp add zapcap -e ZAPCAP_API_KEY=your-key -- npx -y zapcap-mcp
```

Add `--scope user` to make it available across all projects (default is project-local).

### Codex CLI

```bash
codex mcp add zapcap --env ZAPCAP_API_KEY=your-key -- npx -y zapcap-mcp
```

### Cursor

Add to `~/.cursor/mcp.json` (or `.cursor/mcp.json` in a project):

```json
{
  "mcpServers": {
    "zapcap": {
      "command": "npx",
      "args": ["-y", "zapcap-mcp"],
      "env": { "ZAPCAP_API_KEY": "your-zapcap-api-key" }
    }
  }
}
```

### Claude Desktop

Edit `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or
`%APPDATA%\Claude\claude_desktop_config.json` (Windows):

```json
{
  "mcpServers": {
    "zapcap": {
      "command": "npx",
      "args": ["-y", "zapcap-mcp"],
      "env": { "ZAPCAP_API_KEY": "your-zapcap-api-key" }
    }
  }
}
```

Restart Claude Desktop. The `zapcap` tools will appear in the tool picker.

## Environment

| Variable              | Required | Default                 | Notes                                         |
| --------------------- | -------- | ----------------------- | --------------------------------------------- |
| `ZAPCAP_API_KEY`      | yes      | —                       | Your ZapCap API key.                          |
| `ZAPCAP_API_BASE_URL` | no       | `https://api.zapcap.ai` | Override for staging or self-hosted gateways. |

## Tools

| Tool                     | What it does                                                                                                                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `upload_video_by_url`    | Upload a video from a public URL → returns `videoId`.                                                                                                                                                                                 |
| `upload_video_from_path` | Stream a local video file (absolute path) to ZapCap → returns `videoId`.                                                                                                                                                              |
| `list_templates`         | List all caption templates available to the account.                                                                                                                                                                                  |
| `get_user_balance`       | Pre-flight check for remaining USD credit balance.                                                                                                                                                                                    |
| `create_video_task`      | Start a captioning/render task. Supports `transcriptTaskId` (fan-out), bring-your-own `transcript`, `dictionary` (term-biasing), `renderOptions`, `exportSettings`, `transcribeSettings` (b-roll), webhook `notification`, and `ttl`. |
| `get_video_task`         | One-shot task status check.                                                                                                                                                                                                           |
| `wait_for_task`          | Poll a task with exponential backoff until it's done.                                                                                                                                                                                 |
| `update_transcript`      | Edit a transcript before approval (spelling fixes, emoji additions).                                                                                                                                                                  |
| `edit_video`             | Change a finished video's style, caption position, size or colours, b-roll, silence cuts, language or aspect ratio, and render a new copy from the same transcript. `dryRun: true` reads the current settings for free.               |
| `approve_transcript`     | Unblock rendering on a manually-reviewed transcript.                                                                                                                                                                                  |

### The fan-out pattern (5 languages / 5 templates)

Caption one video in N languages without re-transcribing it N times:

```text
1. create_video_task(videoId, templateId, language='en')                    -> taskA
2. wait_for_task(videoId, taskA.taskId, waitFor='transcriptionCompleted')
3. For each lang in [es, fr, de, ja, pt]:
     create_video_task(videoId, templateId,
                       transcriptTaskId=taskA.taskId,
                       translateTo=lang,
                       autoApprove=true)                                    -> 5 render tasks
4. wait_for_task(videoId, taskN) on each in parallel.
```

Same shape for 5-templates — vary `templateId` instead of `translateTo`. The
`transcriptTaskId` parameter is the key — it tells ZapCap to reuse an existing
transcript instead of paying to transcribe again.

### File uploads

Two ingress paths:

- **`upload_video_by_url`** — ZapCap fetches the video from a publicly reachable HTTP(S) URL.
- **`upload_video_from_path`** — the MCP streams a local file from disk directly to
  `POST /videos` via multipart. The file is read with `fs.openAsBlob` and piped through
  `undici.fetch`, so the bytes never get buffered into memory or into the LLM context.
  The path must be absolute. Best for small-to-medium files; for very large files prefer
  a presigned-URL flow.

## Development

```bash
git clone https://github.com/ZapCapAI/zapcap-mcp
cd zapcap-mcp
npm install
ZAPCAP_API_KEY=... npm run dev    # tsx, hot reload
npm run build                      # compile to dist/
npm test                           # unit tests
```

## License

MIT
