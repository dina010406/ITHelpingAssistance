
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const OLLAMA_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434";
const CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL || "llama3.2:3b";
const EMBEDDING_MODEL = process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text";

const STORE_DIR = path.join(__dirname, "..", "data");
const STORE_FILE = path.join(STORE_DIR, "rag-store.json");

async function readStore() {
  await fs.promises.mkdir(STORE_DIR, { recursive: true });

  try {
    const content = await fs.promises.readFile(STORE_FILE, "utf8");
    return JSON.parse(content);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function saveStore(records) {
  await fs.promises.mkdir(STORE_DIR, { recursive: true });

  const temporaryFile = `${STORE_FILE}.tmp`;
  await fs.promises.writeFile(
    temporaryFile,
    JSON.stringify(records),
    "utf8"
  );

  await fs.promises.rename(temporaryFile, STORE_FILE);
}

function splitIntoChunks(text) {
  const cleanedText = text.replace(/\s+/g, " ").trim();
  const chunks = [];
  const chunkSize = 900;
  const overlap = 150;

  let start = 0;

  while (start < cleanedText.length) {
    const end = Math.min(start + chunkSize, cleanedText.length);
    const chunk = cleanedText.slice(start, end).trim();

    if (chunk.length > 0) chunks.push(chunk);
    if (end === cleanedText.length) break;

    start = end - overlap;
  }

  return chunks;
}

async function createEmbedding(text) {
  const response = await fetch(`${OLLAMA_URL}/api/embeddings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: EMBEDDING_MODEL,
      prompt: text
    })
  });

  if (!response.ok) {
    throw new Error(`Ollama embedding error: ${response.status}`);
  }

  const data = await response.json();

  if (!Array.isArray(data.embedding)) {
    throw new Error("Ollama did not return an embedding.");
  }

  return data.embedding;
}

function cosineSimilarity(vectorA, vectorB) {
  if (!vectorA || !vectorB || vectorA.length !== vectorB.length) {
    return 0;
  }

  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;

  for (let i = 0; i < vectorA.length; i++) {
    dotProduct += vectorA[i] * vectorB[i];
    magnitudeA += vectorA[i] * vectorA[i];
    magnitudeB += vectorB[i] * vectorB[i];
  }

  if (magnitudeA === 0 || magnitudeB === 0) return 0;

  return dotProduct / (Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB));
}

async function ingestDocument(documentName, text) {
  const chunks = splitIntoChunks(text);

  if (chunks.length === 0) {
    throw new Error("The document contains no readable text.");
  }

  const documentId = crypto.randomUUID();
  const newRecords = [];

  for (let index = 0; index < chunks.length; index++) {
    const embedding = await createEmbedding(chunks[index]);

    newRecords.push({
      id: crypto.randomUUID(),
      documentId,
      documentName,
      chunkIndex: index,
      text: chunks[index],
      embedding,
      uploadedAt: new Date().toISOString()
    });
  }

  const existingRecords = await readStore();
  await saveStore([...existingRecords, ...newRecords]);

  return {
    documentId,
    documentName,
    chunksCreated: newRecords.length
  };
}

async function findSolution(issue) {
  const records = await readStore();

  if (records.length === 0) {
    return {
      found: false,
      message: "No knowledge documents have been uploaded yet. Ask an administrator to upload IT troubleshooting documents."
    };
  }

  const questionEmbedding = await createEmbedding(issue);

  const relevantChunks = records
    .map((record) => ({
      ...record,
      similarity: cosineSimilarity(questionEmbedding, record.embedding)
    }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 4);

  const context = relevantChunks
    .map((record, index) =>
      `[Source ${index + 1}: ${record.documentName}, section ${record.chunkIndex + 1}]\n${record.text}`
    )
    .join("\n\n");

  const prompt = `
You are an IT helpdesk troubleshooting assistant.

Answer the user's issue using ONLY the supplied knowledge document context.
Do not invent procedures, commands, policies, or facts.
If the context does not contain enough information, clearly say that the uploaded documents do not provide enough information.

Give a practical answer with:
1. Likely cause
2. Step-by-step solution
3. What to do if the issue continues

USER ISSUE:
${issue}

KNOWLEDGE DOCUMENT CONTEXT:
${context}
`;

  const response = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages: [{ role: "user", content: prompt }],
      stream: false,
      options: { temperature: 0.2 }
    })
  });

  if (!response.ok) {
    throw new Error(`Ollama chat error: ${response.status}`);
  }

  const data = await response.json();
  const solution = data.message?.content?.trim();

  if (!solution) {
    throw new Error("Ollama returned an empty answer.");
  }

  return {
    found: true,
    solution,
    source: "Local Document RAG (Ollama)",
    sources: relevantChunks.map((record) => ({
      documentName: record.documentName,
      section: record.chunkIndex + 1,
      similarity: Number(record.similarity.toFixed(4))
    }))
  };
}

async function listDocuments() {
  const records = await readStore();
  const documents = new Map();

  for (const record of records) {
    if (!documents.has(record.documentId)) {
      documents.set(record.documentId, {
        documentId: record.documentId,
        documentName: record.documentName,
        uploadedAt: record.uploadedAt,
        chunks: 0
      });
    }

    documents.get(record.documentId).chunks++;
  }

  return Array.from(documents.values());
}

module.exports = {
  ingestDocument,
  findSolution,
  listDocuments
};
