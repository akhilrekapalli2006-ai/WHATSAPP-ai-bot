const axios = require("axios");

const GRAPH_API_VERSION = "v20.0";

/** Send a plain text WhatsApp message via the Meta Cloud API. */
async function sendMessage(client, toPhone, text) {
  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${client.phoneNumberId}/messages`;
  await axios.post(
    url,
    {
      messaging_product: "whatsapp",
      to: toPhone,
      type: "text",
      text: { body: text },
    },
    {
      headers: {
        Authorization: `Bearer ${client.whatsappToken}`,
        "Content-Type": "application/json",
      },
    }
  );
}

/** Mark an incoming message as read (shows the blue ticks). */
async function markAsRead(client, messageId) {
  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${client.phoneNumberId}/messages`;
  await axios.post(
    url,
    { messaging_product: "whatsapp", status: "read", message_id: messageId },
    { headers: { Authorization: `Bearer ${client.whatsappToken}` } }
  );
}

/**
 * Pull out the useful bits from a Meta webhook POST body.
 * Returns null if this payload isn't a plain incoming text message
 * (e.g. it's a delivery/read status update, which Meta also sends here).
 */
function parseIncoming(body) {
  try {
    const entry = body.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;
    const phoneNumberId = value?.metadata?.phone_number_id;
    const message = value?.messages?.[0];

    if (!message || !phoneNumberId) return null;
    if (message.type !== "text") {
      // Extend here to handle images/audio/documents/buttons, etc.
      return {
        phoneNumberId,
        from: message.from,
        messageId: message.id,
        text: null,
        unsupportedType: message.type,
      };
    }

    return {
      phoneNumberId,
      from: message.from,
      messageId: message.id,
      text: message.text.body,
    };
  } catch {
    return null;
  }
}

module.exports = { sendMessage, markAsRead, parseIncoming };
