---
name: videos
description: Use when the user wants to caption or subtitle a video, translate a video's captions into other languages, find the best short clips in a long video and turn them into captioned 9:16 shorts, or fix the words in captions, using the ZapCap tools. Covers the order of the tool calls, waiting for renders, how to avoid paying for the same transcript twice, and what each job costs.
---

# Captions, translations and shorts with ZapCap

The ZapCap tools work through the user's ZapCap account. Every video they make is charged to the user's ZapCap API credit.

## Before you start

- The video must be reachable by a public link: a direct MP4 or MOV file, or a public Google Drive or Dropbox link. A file on the user's computer or attached to the chat can't be used. Ask for a link.
- If the ZapCap tools aren't available, the user hasn't signed in yet. In Claude Code they run `/mcp`, pick the ZapCap server and sign in with their ZapCap account. API access needs a ZapCap Pro, Agency+ or Scale plan. If a tool says access is refused or the credit has run out, call `open_zapcap` and give the user the link it returns.
- Before you start several videos at once, tell the user roughly what it will cost (see Costs) and check the balance with `get_account`.

## Caption one video

1. `add_video_from_url` with the link. Keep the `videoId`.
2. `list_templates`, unless the user named a style. Pick one that matches what they asked for (for example bold and animated for TikTok or Reels, or plain for interviews), and say which one you picked.
3. `caption_video` with `videoId` and `templateId`. Pass `language` when you know the spoken language. Keep the `taskId`.
4. `wait_for_task`. It waits about 85 seconds. If it answers "Still working", call it again with the same ids until it returns the download link. Don't start a new task while one is still working.
5. Give the user the download link.

## Several languages or styles of one video

Don't caption the video again for each language: that transcribes it every time and charges for it every time.

1. Caption it once in the spoken language (above), and wait with `wait_for_task` and `waitFor: "transcriptionCompleted"`.
2. `translate_captions` with `translateTo` (up to 20 languages) and `transcriptTaskId` set to that task's id. It returns one `taskId` per language.
3. Call `wait_for_task` for each.

For another style of the same video, call `caption_video` again with the new `templateId` and the same `transcriptTaskId`.

## Shorts from a long video

1. `add_video_from_url` with the long video (a podcast, interview or webinar).
2. `make_clips` with `maxClips` (1 to 20) and `length`: `lt_30s`, `gte_30s_lt_60s`, `gte_60s_lt_90s` or `gte_90s_lt_180s`. Add `prompt` to say what the clips should be about. Without `templateId` you get each clip's times and title only.
3. For finished, captioned 9:16 shorts, add `templateId`. The shorts are cut from a transcript of the video, so they also need `transcriptTaskId`:
   - If the video already has a caption task in the language spoken, pass its `taskId`.
   - If not, call `make_clips` with `templateId` and no `transcriptTaskId`. It starts a transcription-only task and returns its `transcriptTaskId` without starting the clip search. Call `wait_for_task` with that id and `waitFor: "transcriptionCompleted"`, then call `make_clips` again with the same settings and `transcriptTaskId`.
4. `wait_for_clips` with the `clipTaskId`, calling it again while it says it is still working. With `templateId`, each clip's short is at `render.downloadUrl`.

## Fix words in the captions

1. `get_transcript` for the finished task.
2. Change only the words that are wrong, and keep every start and end time.
3. `fix_transcript_and_render` with the corrected transcript and the `templateId`, then `wait_for_task` on the new task.

## Costs (ZapCap API prices, US dollars)

- A captioned video: $0.10 a minute at default settings ($0.03 transcription and $0.07 rendering). Higher frame rates, 4K and faster render speeds cost more.
- Each extra language or style that reuses a transcript: $0.07 a minute.
- Clips: $0.075 to $0.15 for each clip returned, depending on the length band, plus $0.03 a minute of the long video for transcription. A transcript is paid for once: passing the `transcriptTaskId` of a task that already transcribed the video adds nothing. Each rendered short adds $0.07 a minute of the short.
- Storage: $0.015 per GB a month.

Full prices are at https://platform.zapcap.ai/docs/billing/.

## Not in this connector

Dubbing (a new voice in another language) and changing a finished video's style or layout aren't available in this version of the connector. They are on the ZapCap web app (`open_zapcap`), and on ZapCap's full MCP server at https://platform.zapcap.ai/mcp.
