export interface ZapCapConfig {
  apiKey: string;
  baseUrl: string;
}

export function loadConfig(): ZapCapConfig {
  const apiKey = process.env.ZAPCAP_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ZAPCAP_API_KEY environment variable is required. Get a key at https://platform.zapcap.ai/dashboard/api-key",
    );
  }
  const baseUrl = (
    process.env.ZAPCAP_API_BASE_URL || "https://api.zapcap.ai"
  ).replace(/\/$/, "");
  return { apiKey, baseUrl };
}
