import { createHmac, timingSafeEqual } from "node:crypto";
import { sendTelegram, truncate } from "../lib/telegram.js";

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function verifySignature(id, timestamp, rawBody, signatureHeader, secret) {
  if (!id || !timestamp || !signatureHeader) return false;

  const timestampNumber = Number(timestamp);
  if (!Number.isFinite(timestampNumber)) return false;
  if (Math.abs(Date.now() / 1000 - timestampNumber) > 300) return false;

  const key = Buffer.from(
    secret.startsWith("whsec_") ? secret.slice(6) : secret,
    "base64",
  );
  const expected = createHmac("sha256", key)
    .update(`${id}.${timestamp}.${rawBody}`)
    .digest("base64");
  const expectedBuffer = Buffer.from(expected);

  return signatureHeader.split(/\s+/).some((entry) => {
    const [version, signature] = entry.split(",");
    if (version !== "v1" || !signature) return false;
    const provided = Buffer.from(signature);
    return (
      provided.length === expectedBuffer.length &&
      timingSafeEqual(provided, expectedBuffer)
    );
  });
}

function stripHtml(value) {
  return String(value || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) {
    console.error("RESEND_WEBHOOK_SECRET is not set.");
    return json({ error: "Webhook is not configured" }, 500);
  }

  const rawBody = await request.text();
  const id =
    request.headers.get("svix-id") || request.headers.get("webhook-id");
  const timestamp =
    request.headers.get("svix-timestamp") ||
    request.headers.get("webhook-timestamp");
  const signature =
    request.headers.get("svix-signature") ||
    request.headers.get("webhook-signature");

  if (!verifySignature(id, timestamp, rawBody, signature, secret)) {
    return json({ error: "Invalid signature" }, 401);
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return json({ error: "Invalid payload" }, 400);
  }

  if (event?.type !== "email.received") {
    return json({ ok: true });
  }

  const data = event.data || {};
  let from = String(data.from || "Unknown sender");
  let to = Array.isArray(data.to) ? data.to.join(", ") : String(data.to || "");
  let subject = String(data.subject || "(no subject)");
  let body = "";

  if (process.env.RESEND_API_KEY && data.email_id) {
    try {
      const response = await fetch(
        `https://api.resend.com/emails/receiving/${encodeURIComponent(data.email_id)}`,
        {
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          },
        },
      );

      if (response.ok) {
        const email = await response.json();
        from = String(email.from || from);
        to = Array.isArray(email.to) ? email.to.join(", ") : to;
        subject = String(email.subject || subject);
        body = String(email.text || "").trim() || stripHtml(email.html);
      } else {
        console.error(
          `Resend content request failed with status ${response.status}`,
        );
      }
    } catch (error) {
      console.error("Resend content request failed:", error?.message || error);
    }
  }

  const alert = [
    "New email received",
    `From: ${from}`,
    to ? `To: ${to}` : "",
    `Subject: ${subject}`,
    body ? `\n${truncate(body, 2500)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  await sendTelegram(alert);
  return json({ ok: true });
}
