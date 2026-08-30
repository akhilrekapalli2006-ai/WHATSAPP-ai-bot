# WhatsApp AI Support Bot (multi-tenant)

An AI customer-support bot that replies to customers over WhatsApp, using
Claude to answer questions grounded in each client's own knowledge base
(FAQs, policies, pricing, hours, etc). Built so you can run **one server**
and onboard **many clients**, each with their own WhatsApp number, tone of
voice, and knowledge base — the setup for reselling this as a service.

## How it works

```
Customer sends WhatsApp message
        │
        ▼
Meta Cloud API → your webhook (POST /webhook)
        │
        ▼
Look up which client owns this WhatsApp number
        │
        ▼
Search that client's knowledge base for relevant snippets
        │
        ▼
Ask Claude to answer, using the snippets + system prompt + recent history
        │
        ▼
Send the reply back via WhatsApp
```

Each client is isolated: their own WhatsApp number (`phone_number_id`), their
own system prompt, their own knowledge base, their own conversation history.

## 1. One-time setup

```bash
npm install
cp .env.example .env
```

Edit `.env`:
- `ANTHROPIC_API_KEY` — from console.anthropic.com
- `WHATSAPP_VERIFY_TOKEN` — make up any random string; you'll paste this same
  value into Meta's webhook setup screen in step 2.

## 2. Meta / WhatsApp Business API setup (per client)

You need a **Meta App** with the WhatsApp product enabled. You can either:
- Use **one Meta App** and add each client as a separate phone number under
  it (simplest to manage), or
- Create a **separate Meta App per client** for stronger isolation/billing
  (better if clients want their own Meta Business Manager).

For each client's WhatsApp number:
1. In [Meta for Developers](https://developers.facebook.com/), create/open
   your App → add the **WhatsApp** product.
2. Under **WhatsApp → API Setup**, note the `phone_number_id`.
3. Generate a **permanent access token**: Business Settings → System Users →
   create a system user → assign the WhatsApp app → generate token (select
   `whatsapp_business_messaging` + `whatsapp_business_management` scopes).
4. Under **WhatsApp → Configuration**, set the webhook:
   - Callback URL: `https://YOUR_DOMAIN/webhook`
   - Verify token: the same `WHATSAPP_VERIFY_TOKEN` from your `.env`
   - Subscribe to the `messages` field.
5. To use their own number (not the free test number), the client verifies
   their business and phone number with Meta (standard WhatsApp Business
   verification — this is Meta's process, not something the code handles).

## 3. Deploy the server

Any Node host works (Railway, Render, Fly.io, a VPS). It just needs to be
reachable over HTTPS at the webhook URL you set in step 2. Locally, tools
like `ngrok` let you test before deploying:

```bash
npm start
# in another terminal, for local testing:
ngrok http 3000
```

## 4. Onboard a client

```bash
npm run add-client
```

Walks you through: business name, `phone_number_id`, access token, and a
short description of what they do (used to write their system prompt). You
can hand-edit `data/clients.json` afterwards to refine the `systemPrompt`
for tone, do's/don'ts, escalation rules, etc.

## 5. Give the client a knowledge base

Export the client's FAQs/policies/pricing/menu/etc to a plain `.txt` file,
then:

```bash
npm run ingest -- <clientId> path/to/faq.txt
```

Run this again any time their info changes — just re-ingest the updated
file (old + new chunks both stay searchable; for a full replace, delete
`data/kb/<clientId>.json` first).

## 6. Test it

Message the client's WhatsApp number from your phone. The bot will:
- Search the knowledge base for relevant chunks
- Ask Claude to answer using only that context
- Reply in the same chat, remembering the last ~10 exchanges

If it doesn't know the answer, it says so and offers to hand off to a human
— it's instructed not to invent policies, prices, or facts.

## Project layout

```
src/
  server.js         Express app — webhook verification + message handling
  db.js              JSON-file storage: clients, conversations, KB chunks
  knowledgeBase.js   Chunking + TF-IDF search (no external embeddings API)
  claude.js          Builds the prompt and calls the Claude API
  whatsapp.js        Sends messages / marks read via Meta Cloud API
scripts/
  add-client.js      CLI: onboard a new client
  ingest.js          CLI: load a client's knowledge base file
data/                JSON storage (gitignored — back this up per client!)
```

## Notes on running this as a resold product

- **Costs to budget for**: Claude API usage (per message) and WhatsApp
  conversation-based pricing from Meta (varies by country/category). Build
  these into what you charge each client.
- **Data isolation**: everything is already keyed by `clientId`, so one
  client's data/history never leaks into another's prompt.
- **Back up `data/`** regularly (or move to a real database once you have
  several paying clients) — it holds every client's config and chat history.
- **Escalation to a human**: the system prompt tells Claude to say "not
  sure" rather than guess. You may want to add a keyword trigger (e.g. the
  word "agent" or "human") that flags the conversation for manual follow-up
  — that's a small addition to `server.js`.
- **Non-text messages** (images, voice notes, documents) currently get a
  polite "please type your question" reply. Extending `whatsapp.js` /
  `claude.js` to handle images (Claude reads images natively) or voice
  notes (needs a transcription step) is a natural next feature to sell as
  an upgrade.
- **Better retrieval at scale**: the built-in search is TF-IDF (fast, free,
  zero dependencies). If a client's knowledge base grows large and answers
  get less precise, swap `knowledgeBase.js`'s `search()` for real vector
  embeddings (e.g. Voyage AI) without changing any other file.
