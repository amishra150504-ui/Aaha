const { getDb } = require("../config/firebase");

async function getPublicSettings(req, res) {
  const db = getDb();
  const ref = db.collection("settings").doc("global");
  const snap = await ref.get();

  if (!snap.exists) {
    const whatsappNumber = process.env.DEFAULT_WHATSAPP_NUMBER || "";
    const whatsappNumbers = whatsappNumber
      ? [{ id: "primary", label: "Primary", number: whatsappNumber, isDefault: true }]
      : [];
    const whatsappContacts = [];
    const linkMessage = "AAHA customer menu link:";
    const shortLinkBase = "";
    const shortLinkSlug = "menu";
    const promoVideoUrl = "";
    await ref.set({
      whatsappNumber,
      whatsappNumbers,
      whatsappContacts,
      linkMessage,
      shortLinkBase,
      shortLinkSlug,
      promoVideoUrl
    });
    return res.json({
      whatsappNumber,
      whatsappNumbers,
      whatsappContacts,
      linkMessage,
      shortLinkBase,
      shortLinkSlug,
      promoVideoUrl
    });
  }

  const data = snap.data();
  let whatsappNumbers = Array.isArray(data.whatsappNumbers) ? data.whatsappNumbers : [];
  const whatsappContacts = Array.isArray(data.whatsappContacts) ? data.whatsappContacts : [];
  if (!whatsappNumbers.length && data.whatsappNumber) {
    whatsappNumbers = [{ id: "primary", label: "Primary", number: data.whatsappNumber, isDefault: true }];
  }
  return res.json({
    whatsappNumber: data.whatsappNumber || "",
    whatsappNumbers,
    whatsappContacts,
    linkMessage: data.linkMessage || "AAHA customer menu link:",
    shortLinkBase: data.shortLinkBase || "",
    shortLinkSlug: data.shortLinkSlug || "menu",
    promoVideoUrl: data.promoVideoUrl || ""
  });
}

async function updateWhatsappNumber(req, res) {
  const { whatsappNumber, whatsappNumbers, whatsappContacts } = req.body || {};
  let numbers = Array.isArray(whatsappNumbers) ? whatsappNumbers : null;
  if (!numbers && whatsappNumber) {
    numbers = [{ id: "primary", label: "Primary", number: whatsappNumber, isDefault: true }];
  }
  if (!numbers) {
    return res.status(400).json({ error: "whatsappNumbers or whatsappNumber is required" });
  }
  numbers = numbers
    .map((n, idx) => ({
      id: n.id || `line_${idx + 1}`,
      label: n.label || `Line ${idx + 1}`,
      number: n.number || "",
      isDefault: !!n.isDefault
    }))
    .filter((n) => n.number.trim().length);

  if (numbers.length && !numbers.some((n) => n.isDefault)) {
    numbers[0].isDefault = true;
  }
  const defaultNumber = numbers.find((n) => n.isDefault)?.number || numbers[0]?.number || "";

  const db = getDb();
  const ref = db.collection("settings").doc("global");
  const update = { whatsappNumbers: numbers, whatsappNumber: defaultNumber };
  if (Array.isArray(whatsappContacts)) update.whatsappContacts = whatsappContacts;
  await ref.set(update, { merge: true });
  return res.json({ whatsappNumbers: numbers, whatsappNumber: defaultNumber, whatsappContacts: whatsappContacts || [] });
}


async function updateLinkSettings(req, res) {
  const { linkMessage, shortLinkBase, shortLinkSlug, promoVideoUrl } = req.body || {};
  const db = getDb();
  const ref = db.collection("settings").doc("global");
  const update = {};
  if (linkMessage !== undefined) update.linkMessage = linkMessage;
  if (shortLinkBase !== undefined) update.shortLinkBase = shortLinkBase;
  if (shortLinkSlug !== undefined) update.shortLinkSlug = shortLinkSlug;
  if (promoVideoUrl !== undefined) update.promoVideoUrl = promoVideoUrl;
  await ref.set(update, { merge: true });
  const snap = await ref.get();
  const data = snap.data();
  return res.json({
    linkMessage: data.linkMessage || "AAHA customer menu link:",
    shortLinkBase: data.shortLinkBase || "",
    shortLinkSlug: data.shortLinkSlug || "menu",
    promoVideoUrl: data.promoVideoUrl || ""
  });
}

module.exports = {
  getPublicSettings,
  updateWhatsappNumber,
  updateLinkSettings
};
