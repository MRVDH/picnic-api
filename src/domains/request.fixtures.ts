import HttpClient from "../http-client";

type SentRequest = { method: string; path: string; body: unknown; headers: Headers };

/** A client whose requests are answered with `response` and kept in `sent`, to test what a method sends. */
export function recordingClient(response: unknown = undefined): { http: HttpClient; sent: SentRequest[] } {
  const sent: SentRequest[] = [];
  const http = new HttpClient({ authKey: "auth-key" });
  global.fetch = jest.fn(async (url: string, init: RequestInit) => {
    const body = typeof init.body === "string" ? JSON.parse(init.body) : init.body;
    sent.push({ method: init.method ?? "GET", path: new URL(url).pathname.replace(/^\/api\/\d+/, ""), body, headers: init.headers as Headers });
    return { ok: true, headers: new Headers(), text: async () => (response === undefined ? "" : JSON.stringify(response)) };
  }) as unknown as typeof fetch;
  return { http, sent };
}

/** One call of a service method and the request it should send. */
export type RequestCase<TService> = [name: string, call: (service: TService) => Promise<unknown>, method: string, path: string, body: unknown];
