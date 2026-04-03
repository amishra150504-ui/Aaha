const jwt = require("jsonwebtoken");
const { getDb } = require("../config/firebase");

async function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const db = getDb();
    const snap = await db.collection("users").doc(payload.userId).get();

    if (!snap.exists) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    req.user = { id: snap.id, ...snap.data() };
    next();
  } catch (err) {
    return res.status(401).json({ error: "Unauthorized" });
  }
}

function isAdmin(user) {
  return user && (user.role === "admin" || user.role === "super_admin");
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Unauthorized" });
  if (!isAdmin(req.user)) return res.status(403).json({ error: "Forbidden" });
  return next();
}

function requirePermission(permission) {
  return (req, res, next) => {
    const user = req.user;
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    if (isAdmin(user)) return next();

    const allowed = user.permissions && user.permissions[permission];
    if (!allowed) {
      return res.status(403).json({ error: "Forbidden" });
    }

    return next();
  };
}

function requireSuperOrPermission(permission) {
  return (req, res, next) => {
    const user = req.user;
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    if (user.role === "super_admin") return next();

    const allowed = user.permissions && user.permissions[permission];
    if (!allowed) {
      return res.status(403).json({ error: "Forbidden" });
    }

    return next();
  };
}

function requireAnyPermission(permissions) {
  return (req, res, next) => {
    const user = req.user;
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    if (isAdmin(user)) return next();

    const allowed = permissions.some(
      (permission) => user.permissions && user.permissions[permission]
    );
    if (!allowed) return res.status(403).json({ error: "Forbidden" });
    return next();
  };
}

function requireSuperOrAny(permissions) {
  return (req, res, next) => {
    const user = req.user;
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    if (user.role === "super_admin") return next();

    const allowed = permissions.some(
      (permission) => user.permissions && user.permissions[permission]
    );
    if (!allowed) return res.status(403).json({ error: "Forbidden" });
    return next();
  };
}

module.exports = { authRequired, requirePermission, requireSuperOrPermission, requireAnyPermission, requireSuperOrAny, isAdmin, requireAdmin };
