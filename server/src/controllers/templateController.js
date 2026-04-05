const { getDb, admin } = require("../config/firebase");

function normalizeString(value) {
  return String(value || "").trim();
}

function mapTemplate(doc) {
  const data = doc.data() || {};
  return {
    id: doc.id,
    messageType: data.messageType || "",
    message: data.message || ""
  };
}

async function listTemplates(req, res) {
  try {
    const db = getDb();
    const snap = await db.collection("message_templates").get();
    const templates = snap.docs
      .map(mapTemplate)
      .sort((a, b) => a.messageType.localeCompare(b.messageType, "en", { sensitivity: "base" }));
    return res.json(templates);
  } catch (err) {
    return res.status(500).json({ error: "Failed to load templates", detail: err.message });
  }
}

async function createTemplate(req, res) {
  try {
    const messageType = normalizeString(req.body?.messageType);
    const message = normalizeString(req.body?.message);
    if (!messageType || !message) {
      return res.status(400).json({ error: "Message type and message are required" });
    }

    const db = getDb();
    const now = admin.firestore.FieldValue.serverTimestamp();
    const payload = { messageType, message, createdAt: now, updatedAt: now };
    const ref = await db.collection("message_templates").add(payload);
    const created = await ref.get();
    return res.status(201).json(mapTemplate(created));
  } catch (err) {
    return res.status(500).json({ error: "Failed to create template", detail: err.message });
  }
}

async function updateTemplate(req, res) {
  try {
    const messageType = normalizeString(req.body?.messageType);
    const message = normalizeString(req.body?.message);
    if (!messageType || !message) {
      return res.status(400).json({ error: "Message type and message are required" });
    }

    const db = getDb();
    const ref = db.collection("message_templates").doc(req.params.id);
    const existing = await ref.get();
    if (!existing.exists) {
      return res.status(404).json({ error: "Template not found" });
    }
    await ref.update({
      messageType,
      message,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    const updated = await ref.get();
    return res.json(mapTemplate(updated));
  } catch (err) {
    return res.status(500).json({ error: "Failed to update template", detail: err.message });
  }
}

async function deleteTemplate(req, res) {
  try {
    const db = getDb();
    const ref = db.collection("message_templates").doc(req.params.id);
    const existing = await ref.get();
    if (!existing.exists) {
      return res.status(404).json({ error: "Template not found" });
    }
    await ref.delete();
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: "Failed to delete template", detail: err.message });
  }
}

module.exports = {
  listTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate
};
