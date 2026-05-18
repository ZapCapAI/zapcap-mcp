import type { ZapCapClient } from "../client.js";

export const inputSchema = {} as const;

export function register(client: ZapCapClient) {
  return {
    name: "get_user_balance",
    description: [
      "Return the authenticated account's remaining ZapCap credit balance in USD (as a string).",
      "Useful as a pre-flight check before fan-out renders, since insufficient balance fails individual tasks.",
    ].join(" "),
    inputSchema,
    handler: async (_args: Record<string, never>) => {
      return await client.send<{ balance: string }>("/user-billing");
    },
  };
}
