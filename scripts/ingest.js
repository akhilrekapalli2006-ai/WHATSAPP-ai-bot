// Usage: npm run ingest -- <clientId> <path-to-text-file> [sourceName]
// Reads a plain-text file (export your PDFs/docs to .txt first) and adds
// it to that client's knowledge base for retrieval at chat time.

const fs = require("fs");
const path = require("path");
const db = require("../src/db");
const kb = require("../src/knowledgeBase");

const [, , clientId, filePath, sourceName] = process.argv;

if (!clientId || !filePath) {
  console.error("Usage: npm run ingest -- <clientId> <path-to-text-file> [sourceName]");
  process.exit(1);
}

const client = db.getClientById(clientId);
if (!client) {
  console.error(`No client found with id "${clientId}". Run "npm run add-client" first.`);
  process.exit(1);
}

if (!fs.existsSync(filePath)) {
  console.error(`File not found: ${filePath}`);
  process.exit(1);
}

const text = fs.readFileSync(filePath, "utf8");
const count = kb.ingestText(clientId, text, sourceName || path.basename(filePath));

console.log(`✅ Added ${count} chunks from ${filePath} to ${client.businessName}'s knowledge base.`);
