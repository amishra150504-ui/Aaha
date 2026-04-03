const { getDb, admin } = require("../config/firebase");

async function listMoney(req, res) {
  const db = getDb();
  const snap = await db.collection("money_entries").orderBy("createdAt", "desc").get();
  const entries = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  return res.json(entries);
}

async function createMoney(req, res) {
  const {
    type,
    amount,
    paymentMethod,
    remarks,
    customerName,
    customerPhone,
    feedback,
    employeeId,
    employeeName
  } = req.body || {};

  if (!type || amount === undefined) {
    return res.status(400).json({ error: "Type and amount are required" });
  }

  const db = getDb();
  const ref = await db.collection("money_entries").add({
    type,
    amount: Number(amount || 0),
    paymentMethod: paymentMethod || "cash",
    remarks: remarks || "",
    customerName: customerName || "",
    customerPhone: customerPhone || "",
    feedback: feedback || "",
    employeeId: employeeId || "",
    employeeName: employeeName || "",
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  const doc = await ref.get();
  return res.status(201).json({ id: ref.id, ...doc.data() });
}

async function updateMoney(req, res) {
  const { id } = req.params;
  const { amount, paymentMethod, remarks, customerName, customerPhone, feedback } = req.body || {};
  const db = getDb();
  const ref = db.collection("money_entries").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "Entry not found" });

  const update = { updatedAt: admin.firestore.FieldValue.serverTimestamp() };
  if (amount !== undefined) update.amount = Number(amount || 0);
  if (paymentMethod !== undefined) update.paymentMethod = paymentMethod;
  if (remarks !== undefined) update.remarks = remarks;
  if (customerName !== undefined) update.customerName = customerName;
  if (customerPhone !== undefined) update.customerPhone = customerPhone;
  if (feedback !== undefined) update.feedback = feedback;

  await ref.update(update);
  const updated = await ref.get();
  return res.json({ id: ref.id, ...updated.data() });
}

async function deleteMoney(req, res) {
  const { id } = req.params;
  const db = getDb();
  const ref = db.collection("money_entries").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "Entry not found" });
  await ref.delete();
  return res.json({ ok: true });
}

module.exports = { listMoney, createMoney, updateMoney, deleteMoney };
