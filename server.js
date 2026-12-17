require("dotenv").config();
const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "";
const COMMANDS_FILE = path.join(__dirname, "commands.json");

function loadCommands() {
  try { return JSON.parse(fs.readFileSync(COMMANDS_FILE, "utf8")); }
  catch { return {}; }
}

function saveCommands(commands) {
  fs.writeFileSync(COMMANDS_FILE, JSON.stringify(commands, null, 2), "utf8");
}

function formatReply(text) {
  return String(text).replaceAll("{owner}", process.env.BOT_OWNER || "مدیر ربات");
}

async function sendWhatsApp(to, body) {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.PHONE_NUMBER_ID;
  if (!token || !phoneId) {
    console.log("DEMO (no Meta credentials):", { to, body });
    return;
  }
  const version = process.env.GRAPH_API_VERSION || "v22.0";
  const url = `https://graph.facebook.com/${version}/${phoneId}/messages`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "text",
      text: { preview_url: false, body }
    })
  });
  const data = await response.json();
  if (!response.ok) console.error("WhatsApp API error:", data);
}

app.get("/", (_req, res) => res.send("پسرک تنهاااا bot server is running."));

app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  if (mode === "subscribe" && token === VERIFY_TOKEN && VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

app.post("/webhook", async (req, res) => {
  res.sendStatus(200);
  try {
    const entries = req.body.entry || [];
    for (const entry of entries) {
      for (const change of (entry.changes || [])) {
        const value = change.value || {};
        for (const message of (value.messages || [])) {
          if (message.type !== "text") continue;
          const from = message.from;
          const incoming = (message.text?.body || "").trim();
          if (!incoming.startsWith(".")) continue;

          const parts = incoming.slice(1).trim().split(/\s+/);
          const command = (parts.shift() || "").toLowerCase();
          const args = parts;
          const commands = loadCommands();
          let reply = commands[command];

          // مدیر می‌تواند بعداً با ویرایش commands.json دستورها را عوض کند.
          if (command === "help") reply = commands.menu || "دستوری ثبت نشده است.";
          if (!reply) reply = "این دستور را نمی‌شناسم. برای دیدن منو .menu را بفرست.";

          await sendWhatsApp(from, formatReply(reply));
        }
      }
    }
  } catch (error) {
    console.error("Webhook processing error:", error);
  }
});

app.listen(PORT, () => console.log(`Bot listening on port ${PORT}`));
