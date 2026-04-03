const express = require("express");
const { authRequired, requireAdmin } = require("../middleware/auth");
const { trackLink, getLinkStats } = require("../controllers/linkController");

const router = express.Router();

router.post("/track", trackLink);
router.get("/stats", authRequired, requireAdmin, getLinkStats);

module.exports = router;
