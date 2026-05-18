import { fetch, request, type FormData } from "undici";
import type { ZapCapConfig } from "./config.js";

export class ZapCapApiError extends Error {
  constructor(
    public status: number,
    public statusText: string,
    public body: unknown,
    public method: string,
    public path: string,
  ) {
    const bodyHint =
      typeof body === "string"
        ? body.slice(0, 500)
        : JSON.stringify(body).slice(0, 500);
    super(
      `ZapCap API ${method} ${path} failed: ${status} ${statusText}. ${bodyHint}`,
    );
    this.name = "ZapCapApiError";
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
}

export class ZapCapClient {
  constructor(private readonly config: ZapCapConfig) {}

  async send<T = unknown>(
    path: string,
    opts: RequestOptions = {},
  ): Promise<T> {
    const { method = "GET", body, query } = opts;
    const url = this.buildUrl(path, query);

    const headers: Record<string, string> = {
      "x-api-key": this.config.apiKey,
      accept: "application/json",
    };
    let payload: string | undefined;
    if (body !== undefined) {
      headers["content-type"] = "application/json";
      payload = JSON.stringify(body);
    }

    const res = await request(url, { method, headers, body: payload });
    const text = await res.body.text();
    return this.parsePayload<T>(res.statusCode, text, method, url.pathname);
  }

  async sendForm<T = unknown>(
    path: string,
    form: FormData,
    opts: {
      query?: Record<string, string | number | boolean | undefined>;
      signal?: AbortSignal;
    } = {},
  ): Promise<T> {
    const url = this.buildUrl(path, opts.query);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "x-api-key": this.config.apiKey,
        accept: "application/json",
      },
      body: form,
      signal: opts.signal,
    });
    const text = await res.text();
    return this.parsePayload<T>(res.status, text, "POST", url.pathname);
  }

  private buildUrl(
    path: string,
    query?: Record<string, string | number | boolean | undefined>,
  ): URL {
    const url = new URL(
      path.startsWith("/") ? path : `/${path}`,
      this.config.baseUrl,
    );
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined) url.searchParams.set(k, String(v));
      }
    }
    return url;
  }

  private parsePayload<T>(
    status: number,
    text: string,
    method: string,
    pathname: string,
  ): T {
    if (status === 204 || text.length === 0) {
      if (status >= 200 && status < 300) return undefined as T;
      throw new ZapCapApiError(status, "", "", method, pathname);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }

    if (status < 200 || status >= 300) {
      let message: string = text;
      if (parsed && typeof parsed === "object" && "message" in parsed) {
        const m = (parsed as { message: unknown }).message;
        if (typeof m === "string") message = m;
      }
      throw new ZapCapApiError(status, message, parsed, method, pathname);
    }

    return parsed as T;
  }
}
