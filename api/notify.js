import { sendTelegram } from "../lib/telegram.js";

const DEFAULT_FORMSPREE_ENDPOINT = "https://formspree.io/f/mkjrgpya";
const DEFAULT_ORIGINS = "https://mericloud.tech,https://www.mericloud.tech";

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function clean(value, max = 5000) {
  return String(value ?? "").trim().slice(0, max);
}

function oneLine(value, max = 500) {
  return clean(value, max).replace(/\s+/g, " ");
}

function originAllowed(origin) {
  if (!origin) return true;
  const allowed = (process.env.ALLOWED_ORIGINS || DEFAULT_ORIGINS)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return allowed.includes(origin);
}

export async function POST(request) {
  const origin = request.headers.get("origin");
  if (!originAllowed(origin)) {
    return json({ error: "Forbidden" }, 403);
  }

  let data;
  try {
    data = await request.json();
  } catch {
    return json({ error: "Invalid request" }, 400);
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return json({ error: "Invalid request" }, 400);
  }

  if (clean(data._gotcha, 200)) {
    return json({ ok: true });
  }

  const email = clean(data.email, 320);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "A valid email address is required" }, 400);
  }

  const form = data.form === "newsletter" ? "newsletter" : "contact";
  const message = clean(data.message, 5000);

  if (form === "contact" && !message) {
    return json({ error: "A message is required" }, 400);
  }

  const payload = {};
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === "string") payload[key] = value.slice(0, 5000);
  }
  payload.form = form;
  payload.email = email;
  if (form === "contact") payload.message = message;

  const endpoint = process.env.FORMSPREE_ENDPOINT || DEFAULT_FORMSPREE_ENDPOINT;
  let response;

  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    console.error("Form delivery failed:", error?.message || error);
    return json({ error: "Could not send the form" }, 502);
  }

  if (!response.ok) {
    console.error(`Form delivery failed with status ${response.status}`);
    return json({ error: "Could not send the form" }, 502);
  }

  const alert =
    form === "newsletter"
      ? ["New newsletter subscriber", `Email: ${email}`].join("\n")
      : [
          "New website enquiry",
          `Name: ${oneLine(data.name, 200) || "Not given"}`,
          `Email: ${email}`,
          `Phone: ${oneLine(data.phone, 100) || "Not given"}`,
          `Organisation: ${oneLine(data.organisation, 200) || "Not given"}`,
          `Topic: ${oneLine(data.topic, 200) || "Not given"}`,
          `Budget: ${oneLine(data.budget, 200) || "Not given"}`,
          `Timeline: ${oneLine(data.timeline, 200) || "Not given"}`,
          `Preferred contact: ${oneLine(data.contact_preference, 100) || "Not given"}`,
          "",
          message,
        ].join("\n");

  await sendTelegram(alert);
  return json({ ok: true });
}
