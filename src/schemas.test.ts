import { describe, expect, it } from "vitest";
import { NotificationSchema, TTLSchema } from "./schemas.js";

describe("ZapCap schema compatibility", () => {
  it("accepts the documented TTL values", () => {
    expect(TTLSchema.options).toEqual(["1d", "7d", "30d"]);
    expect(TTLSchema.safeParse("24h").success).toBe(false);
  });

  it("accepts the documented webhook notification scopes", () => {
    const valid = NotificationSchema.parse({
      type: "webhook",
      recipient: "https://example.com/webhook",
      notificationsFor: ["transcript", "render", "renderProgress"],
    });

    expect(valid.notificationsFor).toEqual([
      "transcript",
      "render",
      "renderProgress",
    ]);
    expect(
      NotificationSchema.safeParse({
        type: "webhook",
        recipient: "https://example.com/webhook",
        notificationsFor: ["render-completed"],
      }).success,
    ).toBe(false);
  });
});
