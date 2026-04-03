const { getDb, admin } = require("../config/firebase");
const { calculateTotals } = require("../utils/calc");

async function createOrder(req, res) {
  const {
    items,
    link_source,
    link_ref,
    customerName,
    customerPhone,
    manual
  } = req.body || {};

  const isManual = manual && typeof manual === "object";
  const hasItems = Array.isArray(items) && items.length > 0;

  if (!hasItems && !isManual) {
    return res.status(400).json({ error: "Items or manual order data are required" });
  }

  const totals = hasItems ? calculateTotals(items) : {
    subtotal: Number(manual.amount || 0),
    delivery_charge: 0,
    total: Number(manual.amount || 0)
  };
  const db = getDb();
  const orderDateKey = new Date().toISOString().slice(0, 10);
  const sameDaySnap = await db.collection("orders").where("orderDateKey", "==", orderDateKey).get();
  const dailyOrderNumber = sameDaySnap.size + 1;

  const ref = await db.collection("orders").add({
    items: hasItems ? items : [],
    subtotal: totals.subtotal,
    delivery_charge: totals.delivery_charge,
    total_amount: totals.total,
    order_source: hasItems ? "whatsapp" : "manual",
    link_source: link_source || "",
    link_ref: link_ref || "",
    status: "not_completed",
    customerName: customerName || manual?.customerName || "",
    customerPhone: customerPhone || manual?.customerPhone || "",
    orderDateKey,
    dailyOrderNumber,
    manual: isManual
      ? {
          productName: manual.productName || "",
          amount: Number(manual.amount || 0),
          remark: manual.remark || ""
        }
      : null,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });

  if (link_source) {
    const dateKey = new Date().toISOString().slice(0, 10);
    const statRef = db.collection("link_stats").doc(`${link_source}_${dateKey}`);
    await statRef.set({
      slug: link_source,
      date: dateKey,
      orderCount: admin.firestore.FieldValue.increment(1),
      lastOrder: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
  }

  const doc = await ref.get();
  return res.status(201).json({ id: ref.id, ...doc.data() });
}

async function listOrders(req, res) {
  const { from, to } = req.query || {};
  const db = getDb();
  let query = db.collection("orders");

  if (from) {
    query = query.where("createdAt", ">=", admin.firestore.Timestamp.fromDate(new Date(from)));
  }
  if (to) {
    query = query.where("createdAt", "<=", admin.firestore.Timestamp.fromDate(new Date(to)));
  }

  query = query.orderBy("createdAt", "desc");

  const snap = await query.get();
  const orders = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  return res.json(orders);
}

async function updateOrder(req, res) {
  const { id } = req.params;
  const { status, customerName, customerPhone, manual, items, total_amount } = req.body || {};
  const db = getDb();
  const ref = db.collection("orders").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "Order not found" });

  const update = { updatedAt: admin.firestore.FieldValue.serverTimestamp() };
  if (status) update.status = status;
  if (customerName !== undefined) update.customerName = customerName;
  if (customerPhone !== undefined) update.customerPhone = customerPhone;
  if (Array.isArray(items)) update.items = items;
  if (total_amount !== undefined) update.total_amount = Number(total_amount || 0);
  if (manual) {
    update.manual = {
      productName: manual.productName || "",
      amount: Number(manual.amount || 0),
      remark: manual.remark || ""
    };
  }

  await ref.update(update);
  const updated = await ref.get();
  return res.json({ id: ref.id, ...updated.data() });
}

async function deleteOrder(req, res) {
  const { id } = req.params;
  const db = getDb();
  const ref = db.collection("orders").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: "Order not found" });
  await ref.delete();
  return res.json({ ok: true });
}

module.exports = { createOrder, listOrders, updateOrder, deleteOrder };
