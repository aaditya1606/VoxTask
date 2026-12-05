import { createHash, timingSafeEqual } from "node:crypto";
import webPush from "npm:web-push@3.6.7";
import { dispatchReminder } from "./dispatch.js";

type Delivery = {
  subscription_id: string;
  endpoint: string;
  task_key: string;
  reminder_at: string;
  attempts: number;
};

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const secret = Deno.env.get("PUSH_CRON_SECRET");
  const supplied = request.headers.get("x-voxtask-cron-secret") ?? "";
  if (!secret || !timingSafeEqual(digest(secret), digest(supplied))) {
    return new Response(null, { status: 401 });
  }
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const subject = Deno.env.get("VAPID_SUBJECT");
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!url || !serviceKey || !subject || !publicKey || !privateKey) {
    console.error("Missing reminder delivery configuration.");
    return new Response(null, { status: 503 });
  }

  async function database(path: string, method: string, body?: object) {
    const result = await fetch(`${url}/rest/v1/${path}`, {
      method,
      redirect: "error",
      headers: {
        apikey: serviceKey!,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    if (!result.ok) {
      await result.body?.cancel();
      throw new Error(`Reminder database request failed with status ${result.status}.`);
    }
    return result;
  }

  const operations = {
    async send(endpoint: string) {
      // An empty Web Push message never sends a task title, identifier, or user data.
      const { headers, method } = webPush.generateRequestDetails({ endpoint }, null, {
        TTL: 3600,
        topic: "voxtask-reminder",
        vapidDetails: { subject, publicKey, privateKey },
      });
      const pushHeaders = new Headers(headers as Record<string, string>);
      pushHeaders.delete("Content-Length");
      const result = await fetch(endpoint, {
        method,
        headers: pushHeaders,
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      await result.body?.cancel();
      return result.status;
    },
    async remove(id: string) {
      const query = new URLSearchParams({ id: `eq.${id}` });
      await database(`reminder_push_subscriptions?${query}`, "DELETE");
    },
    async finish(delivery: Delivery) {
      const query = new URLSearchParams({
        subscription_id: `eq.${delivery.subscription_id}`,
        task_key: `eq.${delivery.task_key}`,
        reminder_at: `eq.${delivery.reminder_at}`,
        attempts: `eq.${delivery.attempts}`,
      });
      await database(`reminder_push_deliveries?${query}`, "PATCH", { finished: true });
    },
  };

  try {
    const claim = await database("rpc/claim_reminder_pushes", "POST", {});
    const deliveries: Delivery[] = await claim.json();
    const counts = { sent: 0, expired: 0, retry: 0, failed: 0 };
    for (let offset = 0; offset < deliveries.length; offset += 10) {
      const batch = deliveries.slice(offset, offset + 10);
      const results = await Promise.allSettled(batch.map((delivery) => dispatchReminder(delivery, operations)));
      for (const result of results) {
        if (result.status === "fulfilled") counts[result.value]++;
        else counts.retry++;
      }
    }
    if (counts.failed || counts.retry) console.warn("Reminder dispatch had unsuccessful deliveries.", counts);
    return Response.json(counts);
  } catch {
    console.error("Couldn’t claim due reminder notifications.");
    return new Response(null, { status: 502 });
  }
});
