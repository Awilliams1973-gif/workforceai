import { matchesVerifiedHostname, parseInquiry } from "./validation.ts";
import type { Inquiry } from "./validation.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Apikey, X-Client-Info",
  "Content-Type": "application/json",
};

function respond(status: number, body: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers });
}

export type InquiryDependencies = {
  consumeIpRateLimit: (ip: string) => Promise<boolean>;
  consumePilotRateLimit: (pilotId: string) => Promise<boolean>;
  getPilot: (id: string) => Promise<{ hostname: string } | null>;
  verify: (token: string, ip: string) => Promise<unknown>;
  save: (inquiry: Inquiry, hostname: string) => Promise<void>;
};

export async function handleInquiry(req: Request, deps: InquiryDependencies | null): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return respond(405, { error: "Method not allowed." });
  if (!deps) {
    console.error("Customer inquiry service is not configured.");
    return respond(503, { error: "The inquiry service is temporarily unavailable." });
  }

  let body: unknown;
  try {
    const reader = req.body?.getReader();
    if (!reader) return respond(400, { error: "Invalid request." });
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16384) {
        await reader.cancel();
        return respond(413, { error: "Request is too large." });
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return respond(400, { error: "Invalid request." });
  }
  const inquiry = parseInquiry(body);
  if (!inquiry) return respond(400, { error: "Enter a message and a valid email address or phone number." });

  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!await deps.consumeIpRateLimit(ip)) return respond(429, { error: "Too many requests. Please try again later." });
    const pilot = await deps.getPilot(inquiry.pilotId);
    if (!pilot) return respond(404, { error: "This inquiry form is unavailable." });
    if (!await deps.consumePilotRateLimit(inquiry.pilotId)) return respond(429, { error: "Too many requests. Please try again later." });
    const result = await deps.verify(inquiry.token, ip);
    if (!matchesVerifiedHostname(result, pilot.hostname)) {
      return respond(403, { error: "Security verification failed. Please try again." });
    }
    await deps.save(inquiry, pilot.hostname);
    return respond(200, { message: "Your message was sent. The business can follow up using your contact information." });
  } catch (error) {
    console.error("Customer inquiry request failed:", error);
    return respond(503, { error: "Your message could not be saved. Please try again." });
  }
}
