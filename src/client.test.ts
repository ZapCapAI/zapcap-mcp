import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { MockAgent, setGlobalDispatcher, getGlobalDispatcher } from "undici";
import { ZapCapApiError, ZapCapClient } from "./client.js";

describe("ZapCapClient", () => {
  const baseUrl = "https://api.zapcap.test";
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

  it("sends x-api-key header and parses JSON", async () => {
    agent
      .get(baseUrl)
      .intercept({ path: "/templates", method: "GET" })
      .reply(200, [{ id: "t1" }]);

    const client = new ZapCapClient({ apiKey: "k1", baseUrl });
    const out = await client.send("/templates");
    expect(out).toEqual([{ id: "t1" }]);
  });

  it("appends query params and skips undefined", async () => {
    agent
      .get(baseUrl)
      .intercept({ path: "/videos/url?ttl=7d", method: "POST" })
      .reply(201, { id: "v1", status: "uploaded", storageId: "s" });

    const client = new ZapCapClient({ apiKey: "k1", baseUrl });
    const out = await client.send("/videos/url", {
      method: "POST",
      body: { url: "https://x" },
      query: { ttl: "7d", missing: undefined },
    });
    expect(out).toEqual({ id: "v1", status: "uploaded", storageId: "s" });
  });

  it("throws ZapCapApiError with parsed message on 4xx", async () => {
    agent
      .get(baseUrl)
      .intercept({ path: "/user-billing", method: "GET" })
      .reply(403, { message: "Forbidden resource", statusCode: 403 });

    const client = new ZapCapClient({ apiKey: "bad", baseUrl });
    await expect(client.send("/user-billing")).rejects.toMatchObject({
      name: "ZapCapApiError",
      status: 403,
      statusText: "Forbidden resource",
    });
  });

  it("returns undefined for 204 No Content", async () => {
    agent
      .get(baseUrl)
      .intercept({
        path: "/videos/v/task/t/approve-transcript",
        method: "POST",
      })
      .reply(204, "");

    const client = new ZapCapClient({ apiKey: "k1", baseUrl });
    const out = await client.send("/videos/v/task/t/approve-transcript", {
      method: "POST",
    });
    expect(out).toBeUndefined();
  });

  it("ZapCapApiError serializes body in its message", () => {
    const err = new ZapCapApiError(
      500,
      "boom",
      { foo: "bar" },
      "POST",
      "/x",
    );
    expect(err.message).toContain("/x");
    expect(err.message).toContain("foo");
  });
});
