// Usage: npm run add-client
// Walks you through registering a new client (a business you're selling
// this bot to) so their WhatsApp number routes to their own system prompt
// and knowledge base.

const readline = require("readline");
const { nanoid } = require("nanoid");
const db = require("../src/db");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

(async () => {
  console.log("\n=== Add a new client ===\n");

  const businessName = await ask("Business name (e.g. 'Luna Dental Clinic'): ");
  const phoneNumberId = await ask(
    "WhatsApp phone_number_id (from Meta App > WhatsApp > API Setup): "
  );
  const whatsappToken = await ask(
    "WhatsApp permanent access token (System User token from Meta Business): "
  );
  const topic = await ask(
    "What topic/business should the bot answer about? (e.g. 'dental clinic services, bookings, and pricing'): "
  );

  const systemPrompt = `You are a helpful, friendly customer support assistant for ${businessName}, which is about: ${topic}.`;

  const client = {
    id: nanoid(8),
    businessName,
    phoneNumberId: phoneNumberId.trim(),
    whatsappToken: whatsappToken.trim(),
    systemPrompt,
    createdAt: new Date().toISOString(),
  };

  db.saveClient(client);

  console.log(`\n✅ Client added. Client ID: ${client.id}`);
  console.log(`Next step — ingest their knowledge base:`);
  console.log(`  npm run ingest -- ${client.id} path/to/faq.txt\n`);

  rl.close();
})();
