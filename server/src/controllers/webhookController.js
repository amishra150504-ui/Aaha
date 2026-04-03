function verifyWebhook(req, res) {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === (process.env.WHATSAPP_VERIFY_TOKEN || "aaha-verify")) {
    return res.status(200).send(challenge);
  }

  return res.status(403).send("Forbidden");
}

function receiveWebhook(req, res) {
  // Placeholder for future WhatsApp Cloud API events.
  // We accept and log without failing.
  // eslint-disable-next-line no-console
  console.log("WhatsApp webhook received:", JSON.stringify(req.body || {}));
  return res.json({ ok: true });
}

module.exports = { verifyWebhook, receiveWebhook };
