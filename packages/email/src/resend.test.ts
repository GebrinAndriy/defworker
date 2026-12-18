import { describe, expect, it } from "vitest";
import { sendWithResend } from "./resend";

const message = { to: "owner@northlane.studio", subject: "Hi", text: "Body" };

describe("sendWithResend", () => {
  it("posts a plain text email with the API key", async () => {
    let request: { url: string; init: RequestInit } | undefined;
    const fakeFetch = (async (url: string, init: RequestInit) => {
      request = { url, init };
      return new Response("{}");
    }) as typeof fetch;

    await sendWithResend("re_key", "DefWorker <hi@example.com>", message, fakeFetch);

    expect(request?.url).toBe("https://api.resend.com/emails");
    expect(new Headers(request?.init.headers).get("authorization")).toBe("Bearer re_key");
    expect(JSON.parse(String(request?.init.body))).toEqual({
      from: "DefWorker <hi@example.com>",
      to: ["owner@northlane.studio"],
      subject: "Hi",
      text: "Body",
    });
  });

  it("passes a reply address on as reply_to", async () => {
    let body: unknown;
    const fakeFetch = (async (_url: string, init: RequestInit) => {
      body = JSON.parse(String(init.body));
      return new Response("{}");
    }) as typeof fetch;

    await sendWithResend("re_key", "hi@example.com", { ...message, replyTo: "agency@northlane.studio" }, fakeFetch);

    expect(body).toMatchObject({ reply_to: "agency@northlane.studio" });
  });

  it("fails loudly when Resend refuses the email", async () => {
    const fakeFetch = (async () => new Response("{}", { status: 422 })) as typeof fetch;

    await expect(sendWithResend("re_key", "hi@example.com", message, fakeFetch)).rejects.toThrow("status 422");
  });
});
