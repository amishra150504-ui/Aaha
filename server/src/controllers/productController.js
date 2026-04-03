const { getDb, admin } = require("../config/firebase");

async function listProducts(req, res) {
  const { q, category } = req.query || {};
  const db = getDb();
  let query = db.collection("products");

  if (category) query = query.where("categoryId", "==", category);
  if (q) {
    const term = q.toLowerCase();
    query = query
      .where("titleLower", ">=", term)
      .where("titleLower", "<=", `${term}\uf8ff`)
      .orderBy("titleLower");
  } else {
    query = query.orderBy("createdAt", "desc");
  }

  const snap = await query.get();
  const products = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  return res.json(products);
}

async function getProduct(req, res) {
  const { id } = req.params;
  const db = getDb();
  const doc = await db.collection("products").doc(id).get();
  if (!doc.exists) return res.status(404).json({ error: "Product not found" });
  return res.json({ id: doc.id, ...doc.data() });
}

async function createProduct(req, res) {
  const payload = req.body || {};
  if (!payload.title || payload.price === undefined) {
    return res.status(400).json({ error: "Title and price are required" });
  }

  const db = getDb();
  const ref = await db.collection("products").add({
    title: payload.title,
    titleLower: String(payload.title).toLowerCase(),
    description: payload.description || "",
    price: Number(payload.price),
    weight: payload.weight || "",
    brand: payload.brand || "",
    type: payload.type || "",
    categoryId: payload.categoryId || payload.category || "",
    images: payload.images || [],
    videos: payload.videos || [],
    stock: payload.stock ?? 0,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  const doc = await ref.get();
  return res.status(201).json({ id: ref.id, ...doc.data() });
}

async function updateProduct(req, res) {
  const { id } = req.params;
  const payload = req.body || {};

  const db = getDb();
  const ref = db.collection("products").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "Product not found" });

  const update = { updatedAt: admin.firestore.FieldValue.serverTimestamp() };
  if (payload.title !== undefined) {
    update.title = payload.title;
    update.titleLower = String(payload.title).toLowerCase();
  }
  if (payload.description !== undefined) update.description = payload.description;
  if (payload.price !== undefined) update.price = Number(payload.price);
  if (payload.weight !== undefined) update.weight = payload.weight;
  if (payload.brand !== undefined) update.brand = payload.brand;
  if (payload.type !== undefined) update.type = payload.type;
  if (payload.categoryId !== undefined) update.categoryId = payload.categoryId;
  if (payload.category !== undefined) update.categoryId = payload.category;
  if (payload.images !== undefined) update.images = payload.images;
  if (payload.videos !== undefined) update.videos = payload.videos;
  if (payload.stock !== undefined) update.stock = payload.stock;

  await ref.update(update);
  const updated = await ref.get();
  return res.json({ id: ref.id, ...updated.data() });
}

async function deleteProduct(req, res) {
  const { id } = req.params;
  const db = getDb();
  const ref = db.collection("products").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "Product not found" });
  await ref.delete();
  return res.json({ ok: true });
}

module.exports = { listProducts, getProduct, createProduct, updateProduct, deleteProduct };
