// Retrieval-augmented generation, dependency-free version.
//
// Instead of calling an external embeddings API (extra cost/latency/another
// account to manage), we use classic TF-IDF cosine similarity over word
// tokens. For FAQ-style customer support content (product info, policies,
// pricing, hours) this works well and has zero moving parts to break.
//
// If a client's knowledge base grows large (100+ pages) and answers feel
// imprecise, swap this module for real embeddings (e.g. Voyage AI, which
// Anthropic recommends) without touching the rest of the app.

const { nanoid } = require("nanoid");
const db = require("./db");

const STOPWORDS = new Set(
  "a an the is are was were be been being to of in on for with and or but if then than as at by from this that these those it its i you he she they we do does did not no yes can could should would will shall may might".split(
    " "
  )
);

function tokenize(text) {
  return (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(
    (w) => w.length > 1 && !STOPWORDS.has(w)
  );
}

function chunkText(text, chunkSize = 220, overlap = 40) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const chunks = [];
  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    const slice = words.slice(i, i + chunkSize).join(" ").trim();
    if (slice) chunks.push(slice);
    if (i + chunkSize >= words.length) break;
  }
  return chunks;
}

/** Ingest raw text into a client's knowledge base. */
function ingestText(clientId, rawText, sourceName = "untitled") {
  const pieces = chunkText(rawText);
  const chunks = pieces.map((text) => ({
    id: nanoid(8),
    source: sourceName,
    text,
    tokens: tokenize(text),
  }));
  db.addChunks(clientId, chunks);
  return chunks.length;
}

function termFreq(tokens) {
  const tf = {};
  for (const t of tokens) tf[t] = (tf[t] || 0) + 1;
  return tf;
}

/** Return the top-K most relevant chunks for a query. */
function search(clientId, query, topK = 4) {
  const chunks = db.getChunks(clientId);
  if (chunks.length === 0) return [];

  const qTokens = tokenize(query);
  if (qTokens.length === 0) return [];
  const qTf = termFreq(qTokens);

  // Document frequency across the whole KB, for IDF weighting.
  const df = {};
  for (const c of chunks) {
    const seen = new Set(c.tokens);
    for (const t of seen) df[t] = (df[t] || 0) + 1;
  }
  const N = chunks.length;
  const idf = (t) => Math.log((N + 1) / ((df[t] || 0) + 1)) + 1;

  const scored = chunks.map((c) => {
    const cTf = termFreq(c.tokens);
    let score = 0;
    for (const t of Object.keys(qTf)) {
      if (cTf[t]) score += qTf[t] * cTf[t] * idf(t) * idf(t);
    }
    // Normalize a bit by chunk length so short precise chunks aren't buried.
    score = score / Math.sqrt(c.tokens.length + 1);
    return { ...c, score };
  });

  return scored
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

module.exports = { ingestText, search, chunkText, tokenize };
