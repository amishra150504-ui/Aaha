const { getDb, admin } = require("../config/firebase");

async function listEmployees(req, res) {
  const db = getDb();
  const snap = await db.collection("employees").orderBy("createdAt", "desc").get();
  const employees = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  return res.json(employees);
}

async function createEmployee(req, res) {
  const {
    name,
    phone,
    address,
    aadharNumber,
    photoUrl,
    aadharUrl,
    remarks
  } = req.body || {};

  if (!name) return res.status(400).json({ error: "Name is required" });

  const db = getDb();
  const ref = await db.collection("employees").add({
    name,
    phone: phone || "",
    address: address || "",
    aadharNumber: aadharNumber || "",
    photoUrl: photoUrl || "",
    aadharUrl: aadharUrl || "",
    remarks: remarks || "",
    status: "working",
    lastStartAt: null,
    lastEndAt: null,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  const doc = await ref.get();
  return res.status(201).json({ id: ref.id, ...doc.data() });
}

async function updateEmployee(req, res) {
  const { id } = req.params;
  const {
    name,
    phone,
    address,
    aadharNumber,
    photoUrl,
    aadharUrl,
    remarks,
    status
  } = req.body || {};

  const db = getDb();
  const ref = db.collection("employees").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "Employee not found" });

  const update = { updatedAt: admin.firestore.FieldValue.serverTimestamp() };
  if (name !== undefined) update.name = name;
  if (phone !== undefined) update.phone = phone;
  if (address !== undefined) update.address = address;
  if (aadharNumber !== undefined) update.aadharNumber = aadharNumber;
  if (photoUrl !== undefined) update.photoUrl = photoUrl;
  if (aadharUrl !== undefined) update.aadharUrl = aadharUrl;
  if (remarks !== undefined) update.remarks = remarks;
  if (status !== undefined) update.status = status;

  await ref.update(update);
  const updated = await ref.get();
  return res.json({ id: ref.id, ...updated.data() });
}

async function deleteEmployee(req, res) {
  const { id } = req.params;
  const db = getDb();
  const ref = db.collection("employees").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "Employee not found" });
  await ref.delete();
  return res.json({ ok: true });
}

async function startAttendance(req, res) {
  const { id } = req.params;
  const db = getDb();
  const ref = db.collection("employees").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "Employee not found" });

  const now = admin.firestore.FieldValue.serverTimestamp();
  await ref.update({
    lastStartAt: now,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  await db.collection("employee_attendance").add({
    employeeId: id,
    startAt: now,
    endAt: null,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });

  const updated = await ref.get();
  return res.json({ id: ref.id, ...updated.data() });
}

async function endAttendance(req, res) {
  const { id } = req.params;
  const db = getDb();
  const ref = db.collection("employees").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "Employee not found" });

  const now = admin.firestore.FieldValue.serverTimestamp();
  await ref.update({
    lastEndAt: now,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  const openSnap = await db
    .collection("employee_attendance")
    .where("employeeId", "==", id)
    .where("endAt", "==", null)
    .orderBy("startAt", "desc")
    .limit(1)
    .get();

  if (!openSnap.empty) {
    await openSnap.docs[0].ref.update({ endAt: now });
  }

  const updated = await ref.get();
  return res.json({ id: ref.id, ...updated.data() });
}

module.exports = {
  listEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  startAttendance,
  endAttendance
};
