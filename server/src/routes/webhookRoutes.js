const express = require("express");
const { verifyWebhook, receiveWebhook } = require("../controllers/webhookController");

const router = express.Router();

router.get("/whatsapp", verifyWebhook);
router.post("/whatsapp", receiveWebhook);

module.exports = router;
