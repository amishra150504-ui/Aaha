const bcrypt = require("bcryptjs");
const { getDb, admin } = require("../config/firebase");

async function listUsers(req, res) {
  const db = getDb();
  const snap = await db.collection("users").orderBy("createdAt", "desc").get();
  const users = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  return res.json(users);
}

async function createUser(req, res) {
  const { username, name, phone, role, permissions, password } = req.body || {};
  if (!username || !name) {
    return res.status(400).json({ error: "Username and name are required" });
  }

  const db = getDb();
  const existing = await db
    .collection("users")
    .where("username", "==", username)
    .limit(1)
    .get();

  if (!existing.empty) {
    return res.status(409).json({ error: "Username already exists" });
  }

  const passwordHash = password ? await bcrypt.hash(password, 10) : "";

  const docRef = await db.collection("users").add({
    username,
    name,
    phone: phone || "",
    role: role || "staff",
    permissions: permissions || {},
    passwordHash,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  const user = await docRef.get();
  return res.status(201).json({ id: docRef.id, ...user.data() });
}

async function updateUser(req, res) {
  const { id } = req.params;
  const { username, name, phone, role, permissions, password } = req.body || {};

  const db = getDb();
  const ref = db.collection("users").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "User not found" });

  const update = { updatedAt: admin.firestore.FieldValue.serverTimestamp() };
  if (username !== undefined) update.username = username;
  if (name !== undefined) update.name = name;
  if (phone !== undefined) update.phone = phone;
  if (role !== undefined) update.role = role;
  if (permissions !== undefined) update.permissions = permissions;
  if (password) update.passwordHash = await bcrypt.hash(password, 10);

  await ref.update(update);
  const updated = await ref.get();
  return res.json({ id: ref.id, ...updated.data() });
}

async function deleteUser(req, res) {
  const { id } = req.params;
  const db = getDb();
  const ref = db.collection("users").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "User not found" });
  await ref.delete();
  return res.json({ ok: true });
}

module.exports = { listUsers, createUser, updateUser, deleteUser };
