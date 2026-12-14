# ZapCap plugin for Claude Code

Caption videos, translate their captions into other languages and cut long videos into captioned 9:16 shorts from Claude Code, using your ZapCap account.

## What it adds

- **The ZapCap MCP server**, ZapCap's hosted connector at `https://platform.zapcap.ai/mcp/directory`, reached over HTTPS. Its tools add a video from a public link, list caption styles, caption a video, translate captions into up to 20 languages, find the best clips in a long video and render them as shorts, wait for renders, read and fix a transcript, and show the account's API credit.
- **A `videos` skill** that tells Claude the order of the tool calls, how to reuse one transcript for several languages, styles or clips (so it isn't paid for twice), and what each job costs.
- **An `api-integration` skill** for when Claude writes code in your project that calls the ZapCap REST API (`https://api.zapcap.ai`): the request flow for uploads, caption tasks, translations, clips and webhooks, the field names, and the mistakes that cost money or get a 400.

The plugin runs no code on your computer. Videos are processed by ZapCap, not locally.

## Install

```bash
claude plugin marketplace add ZapCapAI/zapcap-mcp
claude plugin install zapcap@zapcap
```

The first time a ZapCap tool is needed, run `/mcp`, pick the ZapCap server and sign in with your ZapCap account in the browser. Nothing else is stored in the plugin: no API key, no password.

## What you need

- A ZapCap account on a Pro, Agency+ or Scale plan, with API credit. Every video made through the tools is charged to that credit at ZapCap API prices: $0.10 a minute for a captioned video at default settings. Full prices: https://platform.zapcap.ai/docs/billing/
- Videos reachable by a public link (a direct MP4 or MOV file, or a public Google Drive or Dropbox link).

Dubbing and edits to a finished video are not in this edition. They are on the ZapCap web app and on the full MCP server at `https://platform.zapcap.ai/mcp`, which you can add with `claude mcp add --transport http zapcap https://platform.zapcap.ai/mcp`.

## Help

- Docs: https://platform.zapcap.ai/docs/guides/ai-assistants/
- Support: https://zapcap.ai/contact
- Privacy policy: https://zapcap.ai/privacy-policy
- Terms of service: https://zapcap.ai/terms-of-service
