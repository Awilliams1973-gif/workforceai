import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { handleInquiry } from "./handler.ts";
import type { InquiryDependencies } from "./handler.ts";

const url = Deno.env.get("SUPABASE_URL");
const key = Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const secret = Deno.env.get("CUSTOMER_INQUIRY_TURNSTILE_SECRET_KEY")?.trim();
let deps: InquiryDependencies | null = null;

if (url && key && secret) {
  const supabase = createClient(url, key);
  deps = {
    async consumeIpRateLimit(ip) {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`customer-inquiry:ip:${ip}`));
      const ipKey = Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
      const { data, error } = await supabase.rpc("consume_rate_limit", { p_key: ipKey, p_limit: 30, p_window_seconds: 3600 });
      if (error) throw new Error(`Customer inquiry rate limit failed: ${error.message}`);
      return data === true;
    },
    async consumePilotRateLimit(pilotId) {
      const { data, error } = await supabase.rpc("consume_rate_limit", {
        p_key: `customer-inquiry:pilot:${pilotId}`, p_limit: 120, p_window_seconds: 3600,
      });
      if (error) throw new Error(`Customer inquiry rate limit failed: ${error.message}`);
      return data === true;
    },
    async getPilot(id) {
      const { data, error } = await supabase
        .from("customer_chat_pilots").select("hostname").eq("id", id).eq("enabled", true).maybeSingle();
      if (error) throw new Error(`Customer inquiry pilot lookup failed: ${error.message}`);
      return data;
    },
    async verify(token, ip) {
      const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      });
      if (!response.ok) throw new Error(`Customer inquiry verification failed: ${response.status}`);
      return await response.json();
    },
    async save(inquiry, hostname) {
      const { error } = await supabase.rpc("create_customer_inquiry", {
        p_pilot_id: inquiry.pilotId,
        p_hostname: hostname,
        p_name: inquiry.name,
        p_email: inquiry.email,
        p_phone: inquiry.phone,
        p_message: inquiry.message,
      });
      if (error) throw new Error(`Customer inquiry save failed: ${error.message}`);
    },
  };
}

Deno.serve((req: Request) => handleInquiry(req, deps));
