import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { MockAgent, setGlobalDispatcher, getGlobalDispatcher } from "undici";
import { ZapCapClient } from "../client.js";
import { AutoCutSettingsSchema } from "../schemas.js";
import { EditChangesSchema, register } from "./edit-video.js";

const baseUrl = "https://api.zapcap.test";
const videoId = "11111111-1111-4111-8111-111111111111";
const taskId = "22222222-2222-4222-8222-222222222222";
const path = `/videos/${videoId}/tasks/${taskId}/edit`;

describe("edit_video", () => {
  let agent: MockAgent;
  let original: ReturnType<typeof getGlobalDispatcher>;

  beforeEach(() => {
    original = getGlobalDispatcher();
    agent = new MockAgent();
    agent.disableNetConnect();
    setGlobalDispatcher(agent);
  });

  afterEach(async () => {
    await agent.close();
    setGlobalDispatcher(original);
  });

  const tool = () => register(new ZapCapClient({ apiKey: "k1", baseUrl }));

  it("dry run with no changes reads the current settings", async () => {
    let sent: unknown;
    agent
      .get(baseUrl)
      .intercept({
        path,
        method: "POST",
        body: (b) => {
          sent = JSON.parse(b);
          return true;
        },
      })
      .reply(200, { dryRun: true, current: { styleOptions: { top: 50 } } });

    const out = await tool().handler({ videoId, taskId, dryRun: true });
    expect(sent).toEqual({ changes: {}, dryRun: true });
    expect(out).toMatchObject({
      videoId,
      dryRun: true,
      current: { styleOptions: { top: 50 } },
    });
  });

  it("a real edit posts the changes and ttl and returns the new taskId", async () => {
    let sent: unknown;
    agent
      .get(baseUrl)
      .intercept({
        path: `${path}?ttl=1d`,
        method: "POST",
        body: (b) => {
          sent = JSON.parse(b);
          return true;
        },
      })
      .reply(201, {
        taskId: "33333333-3333-4333-8333-333333333333",
        summary: ["Captions higher"],
      });

    const changes = {
      renderOptions: { styleOptions: { top: 30, fontColor: "#FFFF00" } },
    };
    const out = await tool().handler({ videoId, taskId, changes, ttl: "1d" });
    expect(sent).toEqual({ changes, dryRun: false });
    expect(out).toMatchObject({
      videoId,
      taskId: "33333333-3333-4333-8333-333333333333",
    });
  });

  it("refuses a real edit with nothing to change, without calling the API", async () => {
    await expect(tool().handler({ videoId, taskId })).rejects.toThrow(
      /Nothing to change/,
    );
    await expect(
      tool().handler({ videoId, taskId, changes: {} }),
    ).rejects.toThrow(/Nothing to change/);
  });

  it("changes take only what an edit can change", () => {
    expect(
      EditChangesSchema.safeParse({
        exportSettings: { aspectRatio: "9:16", fit: "cover" },
      }).success,
    ).toBe(true);
    expect(
      EditChangesSchema.safeParse({
        renderOptions: { styleOptions: { top: 90 } },
      }).success,
    ).toBe(false);
    expect(
      EditChangesSchema.safeParse({
        renderOptions: { styleOptions: { fontWeight: 700 } },
      }).success,
    ).toBe(false);
    expect(
      EditChangesSchema.safeParse({
        autoCutSettings: { disfluencyRemoval: true },
      }).success,
    ).toBe(false);
    expect(EditChangesSchema.safeParse({ music: "lofi" }).success).toBe(false);
  });
});

describe("autoCutSettings", () => {
  it("has no filler-word option (the renderer never cuts filler words)", () => {
    expect(
      AutoCutSettingsSchema.safeParse({ silenceRemoval: 0.3 }).success,
    ).toBe(true);
    expect(
      AutoCutSettingsSchema.safeParse({ disfluencyRemoval: true }).success,
    ).toBe(false);
  });
});
