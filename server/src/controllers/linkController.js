const { getDb, admin } = require("../config/firebase");

function getDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

async function trackLink(req, res) {
  const db = getDb();
  const slug = (req.body && req.body.slug) || req.query.slug || "menu";
  const key = getDateKey();
  const ref = db.collection("link_stats").doc(`${slug}_${key}`);
  await ref.set({
    slug,
    date: key,
    count: admin.firestore.FieldValue.increment(1),
    lastOpened: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
  return res.json({ ok: true });
}

async function getLinkStats(req, res) {
  const slug = req.query.slug || "menu";
  const days = Math.min(30, Math.max(1, Number(req.query.days || 7)));
  const from = req.query.from || null;
  const to = req.query.to || null;
  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  const startKey = from || getDateKey(since);
  const endKey = to || getDateKey(new Date());

  const db = getDb();
  const snap = await db.collection("link_stats")
    .orderBy("date", "desc")
    .limit(200)
    .get();

  const items = snap.docs
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .filter((item) => item.slug === slug)
    .filter((item) => item.date >= startKey && item.date <= endKey);
  const total = items.reduce((sum, item) => sum + (item.count || 0), 0);
  const totalOrders = items.reduce((sum, item) => sum + (item.orderCount || 0), 0);
  const lastOpened = items.length ? items[0].lastOpened || null : null;
  const lastOrder = items.length ? items[0].lastOrder || null : null;

  return res.json({ total, totalOrders, lastOpened, lastOrder, items });
}

module.exports = { trackLink, getLinkStats };
