import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization header" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = (Deno.env.get("SB_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY"))!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return json({ error: "Unauthorized" }, 401);

    const origin = req.headers.get("origin");
    let returnUrl: string;
    try {
      returnUrl = `${new URL(origin ?? "").origin}/dashboard`;
    } catch {
      return json({ error: "Missing application origin" }, 400);
    }

    const serviceClient = createClient(
      supabaseUrl,
      (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!
    );

    // The customer id always comes from the caller's own subscription row, never from the request body.
    const { data: subscription, error: subscriptionError } = await serviceClient
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .not("stripe_customer_id", "is", null)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (subscriptionError) {
      console.error("Failed to load subscription for billing portal:", subscriptionError.code);
      return json({ error: "Could not open billing portal" }, 500);
    }
    if (!subscription?.stripe_customer_id) return json({ error: "No subscription found" }, 404);

    const runtimeStripeKey = Deno.env.get("STRIPE_SECRET_KEY")?.trim();
    const { data: secretRow } = await serviceClient
      .from("app_secrets")
      .select("key_value")
      .eq("key_name", "STRIPE_SECRET_KEY")
      .maybeSingle();
    const stripeKey = runtimeStripeKey || secretRow?.key_value?.trim();
    if (!stripeKey) return json({ error: "Stripe not configured" }, 500);

    const portalResponse = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Bearer ${stripeKey}`,
      },
      body: new URLSearchParams({
        customer: subscription.stripe_customer_id,
        return_url: returnUrl,
      }),
    });

    if (!portalResponse.ok) {
      const err = await portalResponse.json().catch(() => ({}));
      const safeMessage = String(err?.error?.message ?? "").replace(/[sr]k_(live|test)_\w+/g, "[redacted]").slice(0, 200);
      console.error("Stripe billing portal session failed:", portalResponse.status, err?.error?.type, err?.error?.code, safeMessage);
      return json({ error: "Could not open billing portal" }, 500);
    }

    const session = await portalResponse.json();
    return json({ url: session.url });
  } catch (err) {
    console.error("stripe-portal error:", err instanceof Error ? err.message : err);
    return json({ error: "Could not open billing portal" }, 500);
  }
});
