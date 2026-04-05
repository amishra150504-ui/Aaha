const express = require("express");
const path = require("path");
const cors = require("cors");
const morgan = require("morgan");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");

const { initFirebase, getDb, admin } = require("./config/firebase");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const moneyRoutes = require("./routes/moneyRoutes");
const employeeRoutes = require("./routes/employeeRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const settingsRoutes = require("./routes/settingsRoutes");
const webhookRoutes = require("./routes/webhookRoutes");
const linkRoutes = require("./routes/linkRoutes");
const templateRoutes = require("./routes/templateRoutes");

dotenv.config();
// eslint-disable-next-line no-console
console.log("Booting AAHA server...");
try {
  initFirebase();
} catch (err) {
  // eslint-disable-next-line no-console
  console.error("Firebase init error:", err.message);
}

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(morgan("dev"));
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/", (req, res) => {
  res.redirect("/links/index.html");
});

app.get("/api/version", (req, res) => {
  res.json({ version: "2026-03-26-auth-v2" });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/money", moneyRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/webhooks", webhookRoutes);
app.use("/api/links", linkRoutes);
app.use("/api/templates", templateRoutes);

app.get("/admin", (req, res) => {
  res.redirect("/admin/login.html");
});

app.get("/menu", (req, res) => {
  res.redirect("/menu/index.html");
});

app.get("/s/:slug", async (req, res) => {
  const slug = req.params.slug || "menu";
  try {
    const { trackLink } = require("./controllers/linkController");
    await trackLink({ ...req, query: { ...req.query, slug } }, { json: () => {} });
  } catch (err) {
    // ignore tracking errors
  }
  res.redirect(`/menu/index.html?src=short&slug=${encodeURIComponent(slug)}`);
});

app.get("/links", (req, res) => {
  res.redirect("/links/index.html");
});

app.use((err, req, res, next) => {
  // eslint-disable-next-line no-console
  console.error(err);
  res.status(500).json({ error: "Server error", detail: err.message });
});

async function ensureAdmin() {
  const phone = process.env.DEFAULT_ADMIN_PHONE;
  const password = process.env.DEFAULT_ADMIN_PASSWORD;
  const name = process.env.DEFAULT_ADMIN_NAME || "Admin";
  const username = process.env.DEFAULT_ADMIN_USERNAME || "admin";

  if (!password || !username) return;

  const db = getDb();
  const existing = await db
    .collection("users")
    .where("username", "==", username)
    .limit(1)
    .get();

  if (!existing.empty) return;

  const permissions = {
    add_product: true,
    edit_product: true,
    delete_product: true,
    view_orders: true,
    view_analytics: true,
    manage_categories: true
  };

  const passwordHash = await bcrypt.hash(password, 10);
  await db.collection("users").add({
    username,
    name,
    phone: phone || "",
    role: "admin",
    permissions,
    passwordHash,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  // eslint-disable-next-line no-console
  console.log("Default admin created");
}

ensureAdmin().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("Failed to init Firebase", err);
});

module.exports = { app, ensureAdmin };
