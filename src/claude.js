const Anthropic = require("@anthropic-ai/sdk");

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

/**
 * Ask Claude to answer a customer's WhatsApp message, grounded in the
 * client's own system prompt + retrieved knowledge base chunks.
 */
async function generateReply({ client, history, kbChunks, userMessage }) {
  const knowledgeBlock = kbChunks.length
    ? kbChunks
        .map((c, i) => `[Snippet ${i + 1} — source: ${c.source}]\n${c.text}`)
        .join("\n\n")
    : "(No matching knowledge base snippets were found for this question.)";

  const systemPrompt = `${client.systemPrompt}

You are answering as the official WhatsApp assistant for "${client.businessName}".
Only answer using the CONTEXT below plus general customer-service courtesy.
If the answer isn't in the context and isn't common sense about the business,
say you're not sure and offer to connect the customer with a human — do not
invent facts, prices, or policies.
Keep replies short and conversational, like a real WhatsApp message (a few
sentences, no long essays, no markdown headers).

CONTEXT:
${knowledgeBlock}`;

  const messages = history
    .map((h) => ({ role: h.role, content: h.content }))
    .concat([{ role: "user", content: userMessage }]);

  const response = await anthropic.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 400,
    system: systemPrompt,
    messages,
  });

  const textBlock = response.content.find((b) => b.type === "text");
  return textBlock ? textBlock.text.trim() : "Sorry, I couldn't generate a reply.";
}

module.exports = { generateReply };
