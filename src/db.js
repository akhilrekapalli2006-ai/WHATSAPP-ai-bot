// Lightweight JSON-file datastore.
// Good enough to run a real multi-client bot; swap for Postgres/Mongo later
// if you outgrow it (the function signatures below are the only thing you'd
// need to re-implement).

const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "..", "data");
const CLIENTS_FILE = path.join(DATA_DIR, "clients.json");
const CONVOS_DIR = path.join(DATA_DIR, "conversations");
const KB_DIR = path.join(DATA_DIR, "kb");

for (const dir of [DATA_DIR, CONVOS_DIR, KB_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}
if (!fs.existsSync(CLIENTS_FILE)) fs.writeFileSync(CLIENTS_FILE, "[]");

function readJSON(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}
function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

// ---------- Clients ----------
function getClients() {
  return readJSON(CLIENTS_FILE, []);
}
function saveClient(client) {
  const clients = getClients();
  const idx = clients.findIndex((c) => c.id === client.id);
  if (idx >= 0) clients[idx] = client;
  else clients.push(client);
  writeJSON(CLIENTS_FILE, clients);
}
function getClientByPhoneNumberId(phoneNumberId) {
  return getClients().find((c) => c.phoneNumberId === phoneNumberId);
}
function getClientById(id) {
  return getClients().find((c) => c.id === id);
}

// ---------- Conversation history (per client, per end-user WhatsApp number) ----------
function convoFile(clientId, userPhone) {
  return path.join(CONVOS_DIR, `${clientId}__${userPhone}.json`);
}
function getHistory(clientId, userPhone) {
  return readJSON(convoFile(clientId, userPhone), []);
}
function appendHistory(clientId, userPhone, role, content) {
  const history = getHistory(clientId, userPhone);
  history.push({ role, content, ts: Date.now() });
  // Keep the last 20 turns so prompts stay small and cheap.
  const trimmed = history.slice(-20);
  writeJSON(convoFile(clientId, userPhone), trimmed);
  return trimmed;
}

// ---------- Knowledge base chunks ----------
function kbFile(clientId) {
  return path.join(KB_DIR, `${clientId}.json`);
}
function getChunks(clientId) {
  return readJSON(kbFile(clientId), []);
}
function saveChunks(clientId, chunks) {
  writeJSON(kbFile(clientId), chunks);
}
function addChunks(clientId, newChunks) {
  const chunks = getChunks(clientId);
  writeJSON(kbFile(clientId), chunks.concat(newChunks));
}

module.exports = {
  getClients,
  saveClient,
  getClientByPhoneNumberId,
  getClientById,
  getHistory,
  appendHistory,
  getChunks,
  saveChunks,
  addChunks,
};
