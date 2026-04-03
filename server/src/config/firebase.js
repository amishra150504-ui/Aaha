const admin = require("firebase-admin");
const path = require("path");
const fs = require("fs");

let initialized = false;

function initFirebase() {
  if (initialized) return admin;

  const jsonEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (jsonEnv) {
    try {
      const raw = jsonEnv.trim();
      const parsed = raw.startsWith("{")
        ? JSON.parse(raw)
        : JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
      admin.initializeApp({
        credential: admin.credential.cert(parsed)
      });
      initialized = true;
      return admin;
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON", err);
    }
  }

  const keyPath = process.env.FIREBASE_SERVICE_ACCOUNT || "keys/firebase-admin.json";
  const absolutePath = path.isAbsolute(keyPath)
    ? keyPath
    : path.join(process.cwd(), keyPath);

  if (fs.existsSync(absolutePath)) {
    // eslint-disable-next-line import/no-dynamic-require, global-require
    const serviceAccount = require(absolutePath);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
  } else {
    admin.initializeApp();
  }

  initialized = true;
  return admin;
}

function getDb() {
  if (!initialized) initFirebase();
  return admin.firestore();
}

module.exports = { initFirebase, getDb, admin };
