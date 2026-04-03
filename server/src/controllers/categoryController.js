const { getDb, admin } = require("../config/firebase");

async function listCategories(req, res) {
  const db = getDb();
  const snap = await db.collection("categories").orderBy("createdAt", "desc").get();
  const categories = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  return res.json(categories);
}

async function createCategory(req, res) {
  const { name, image } = req.body || {};
  if (!name) return res.status(400).json({ error: "Name is required" });

  const db = getDb();
  const ref = await db.collection("categories").add({
    name,
    image: image || "",
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  const doc = await ref.get();
  return res.status(201).json({ id: ref.id, ...doc.data() });
}

async function updateCategory(req, res) {
  const { id } = req.params;
  const { name, image } = req.body || {};

  const db = getDb();
  const ref = db.collection("categories").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "Category not found" });

  const update = { updatedAt: admin.firestore.FieldValue.serverTimestamp() };
  if (name !== undefined) update.name = name;
  if (image !== undefined) update.image = image;

  await ref.update(update);
  const updated = await ref.get();
  return res.json({ id: ref.id, ...updated.data() });
}

async function deleteCategory(req, res) {
  const { id } = req.params;
  const db = getDb();
  const ref = db.collection("categories").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "Category not found" });
  await ref.delete();
  return res.json({ ok: true });
}

module.exports = { listCategories, createCategory, updateCategory, deleteCategory };
