---
name: api-integration
description: Use when writing, reviewing or fixing code that calls the ZapCap REST API (api.zapcap.ai) in the user's project, for example to upload videos, create caption tasks, caption one video in several languages, cut clips or rendered shorts from a long video, poll tasks or handle ZapCap webhooks. Gives the request flow, the field names and the mistakes that cost money or get a 400.
---

# Adding the ZapCap API to a project

Use this when the user's own code will call ZapCap. To caption a video now, in this conversation, use the ZapCap tools and the `videos` skill instead.

Check a field in the API reference before you use it, and don't guess field names:

- Docs as Markdown: https://platform.zapcap.ai/docs/llms-full.txt (all pages in one file; https://platform.zapcap.ai/docs/llms.txt is the index)
- API reference: https://platform.zapcap.ai/docs/api
- OpenAPI 3 spec: https://api.zapcap.ai/api-json
- Node.js: the `zapcap` package on npm (`npm install zapcap`) covers these endpoints with types.

## Auth

Send the API key in the `x-api-key` header on every request, read from an environment variable such as `ZAPCAP_API_KEY`. Never put the key in browser code or commit it. The user copies the key from https://platform.zapcap.ai/dashboard/api-key. API access needs a ZapCap Pro, Agency+ or Scale plan with API credit.

## One captioned video

1. Upload: `POST /videos/url` with `{"url": "<public video URL>"}`, or `POST /videos` as multipart/form-data with a `file` field. Keep the returned `id` (the videoId).
2. Template: `GET /templates` and use one template's `id`.
3. Task: `POST /videos/{videoId}/task` with `{"templateId": "<id>", "autoApprove": true, "language": "<spoken language, ISO 639-1>"}`. Keep the returned `taskId`.
4. Wait: poll `GET /videos/{videoId}/task/{taskId}` every few seconds until `status` is `completed` or `failed`. Or add a webhook to the task: `"notification": {"type": "webhook", "notificationsFor": ["render"], "recipient": "<https URL>"}`. Verify each call's `x-signature` header (HMAC-SHA256, hex, of the JSON body, keyed with the webhook secret from the API key page), and skip events whose `eventId` was already handled.
5. Download from `downloadUrl` on the completed task. A webhook's `renderUrl` expires after 60 minutes, so download it straight away.

Without `autoApprove: true` a task stops at `transcriptionCompleted` and waits: nothing is rendered or charged for rendering until `POST /videos/{videoId}/task/{taskId}/approve-transcript`. Use that to fix words first (`PUT .../transcript`), or to get a transcript only.

## Several languages of one video

Don't create one task per language from scratch: each transcribes the video again and is charged for it.

1. Create one task in the spoken language and wait until its status is `transcriptionCompleted` or later.
2. `POST /videos/{videoId}/tasks/translations` with `{"templateId": "<id>", "translateTo": ["es", "fr", "de"], "transcriptTaskId": "<taskId from 1>", "autoApprove": true}`. Up to 20 languages in one request. `tasks` has one task id per language; retry the languages listed in `notCreated`. Poll each task as above.

## Clips and rendered shorts from a long video

`POST /videos/{videoId}/clipTask` with `{"clipExtractMode": "clips_metadata", "maxClips": 5, "durationRange": "gte_30s_lt_60s"}`.

- Always send `"clipExtractMode": "clips_metadata"`, or the request gets a 400.
- `maxClips` is a whole number from 1 to 20. `durationRange` is one of `lt_30s`, `gte_30s_lt_60s`, `gte_60s_lt_90s`, `gte_90s_lt_180s`.
- Optional: `prompt` (what to look for) and `"range": {"start": 0, "end": 1800}` in seconds.
- `transcriptTaskId`: a caption task of the same video, in the spoken language, that has finished transcribing. The clip task then has no transcription fee.
- `"render": {"templateId": "<id>"}` also returns each clip as a captioned 9:16 short, and needs `transcriptTaskId` (400 without it). If the video has no caption task yet, create one with `autoApprove: false` so the long video is transcribed but not rendered, wait for `transcriptionCompleted`, then use its id.
- Poll `GET /videos/{videoId}/clipTask/{clipTaskId}` until `status` is `completed` or `failed`. Each rendered short is in the clip's `render.downloadUrl`.

## Errors and costs

Check the HTTP status of every call and show the API's error message to the user. A 403 means the key is missing or wrong, or the account isn't on a plan with API access. A 400 "Upload limit exceeded", or a task that fails with "Insufficient Balance", means the API credit has run out.

Prices (US dollars, default settings): $0.10 a minute for a captioned video ($0.03 transcription, $0.07 rendering); each extra language or style that reuses a transcript $0.07 a minute; clips $0.075 to $0.15 each plus $0.03 a minute for transcription unless `transcriptTaskId` is given; storage $0.015 per GB a month. Full prices: https://platform.zapcap.ai/docs/billing/
