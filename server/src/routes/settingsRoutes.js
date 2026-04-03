const express = require("express");
const { authRequired, requireAdmin } = require("../middleware/auth");
const {
  getPublicSettings,
  updateWhatsappNumber,
  updateLinkSettings
} = require("../controllers/settingsController");

const router = express.Router();

router.get("/public", getPublicSettings);
router.put("/whatsapp", authRequired, requireAdmin, updateWhatsappNumber);
router.put("/links", authRequired, requireAdmin, updateLinkSettings);

module.exports = router;
