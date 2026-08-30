require("dotenv").config();
const express = require("express");
const db = require("./db");
const kb = require("./knowledgeBase");
const whatsapp = require("./whatsapp");
const claude = require("./claude");

const app = express();
app.use(express.json());

// ---------- Webhook verification (Meta calls this once, when you save the
// webhook URL in the App dashboard) ----------
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// ---------- Incoming messages ----------
app.post("/webhook", async (req, res) => {
  // Always ack immediately so Meta doesn't retry/duplicate the message.
  res.sendStatus(200);

  const incoming = whatsapp.parseIncoming(req.body);
  if (!incoming) return; // status update or malformed payload, ignore

  const client = db.getClientByPhoneNumberId(incoming.phoneNumberId);
  if (!client) {
    console.warn(`No client configured for phone_number_id ${incoming.phoneNumberId}`);
    return;
  }

  try {
    await whatsapp.markAsRead(client, incoming.messageId);

    if (!incoming.text) {
      await whatsapp.sendMessage(
        client,
        incoming.from,
        "I can only read text messages right now — could you type your question?"
      );
      return;
    }

    const history = db.getHistory(client.id, incoming.from);
    const kbChunks = kb.search(client.id, incoming.text, 4);

    const reply = await claude.generateReply({
      client,
      history,
      kbChunks,
      userMessage: incoming.text,
    });

    await whatsapp.sendMessage(client, incoming.from, reply);

    db.appendHistory(client.id, incoming.from, "user", incoming.text);
    db.appendHistory(client.id, incoming.from, "assistant", reply);
  } catch (err) {
    console.error("Error handling message:", err?.response?.data || err);
    try {
      await whatsapp.sendMessage(
        client,
        incoming.from,
        "Sorry, something went wrong on our end — please try again in a moment."
      );
    } catch {
      /* swallow secondary failure */
    }
  }
});

app.get("/health", (_req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`WhatsApp AI bot listening on port ${PORT}`));
