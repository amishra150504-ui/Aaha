const { getDb, admin } = require("../config/firebase");

function getRangeFromQuery(query) {
  const now = new Date();
  const range = query.range;

  if (query.from || query.to) {
    return {
      from: query.from ? new Date(query.from) : null,
      to: query.to ? new Date(query.to) : null
    };
  }

  if (!range) return { from: null, to: null };

  const start = new Date(now);

  if (range === "today") {
    start.setHours(0, 0, 0, 0);
    return { from: start, to: now };
  }

  if (range === "weekly") {
    start.setDate(now.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return { from: start, to: now };
  }

  if (range === "monthly") {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    return { from: start, to: now };
  }

  if (range === "yearly") {
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);
    return { from: start, to: now };
  }

  return { from: null, to: null };
}

async function getAnalytics(req, res) {
  const { from, to } = getRangeFromQuery(req.query || {});
  const db = getDb();
  let query = db.collection("orders");

  if (from) {
    query = query.where("createdAt", ">=", admin.firestore.Timestamp.fromDate(from));
  }
  if (to) {
    query = query.where("createdAt", "<=", admin.firestore.Timestamp.fromDate(to));
  }

  const snap = await query.get();
  const orders = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

  let totalSales = 0;
  let completedSales = 0;
  let pendingSales = 0;
  let completedOrders = 0;
  let pendingOrders = 0;
  const productMap = new Map();

  orders.forEach((order) => {
    totalSales += Number(order.total_amount || 0);
    if (order.status === "completed") {
      completedSales += Number(order.total_amount || 0);
      completedOrders += 1;
    } else {
      pendingSales += Number(order.total_amount || 0);
      pendingOrders += 1;
    }
    (order.items || []).forEach((item) => {
      const key = item.product_id || item.name || "unknown";
      const current = productMap.get(key) || {
        product_id: item.product_id || "",
        name: item.name || "Unknown",
        quantity: 0,
        revenue: 0
      };
      current.quantity += Number(item.quantity || 0);
      current.revenue += Number(item.price || 0) * Number(item.quantity || 0);
      productMap.set(key, current);
    });
  });

  const products = Array.from(productMap.values()).sort((a, b) => b.quantity - a.quantity);
  const highest = products[0] || null;
  const lowest = products.length ? products[products.length - 1] : null;

  return res.json({
    range: { from, to },
    totals: {
      totalSales,
      totalOrders: orders.length,
      completedSales,
      pendingSales,
      completedOrders,
      pendingOrders
    },
    products,
    highestSelling: highest,
    lowestSelling: lowest
  });
}

module.exports = { getAnalytics };
