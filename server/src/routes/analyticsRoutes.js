const express = require("express");
const { authRequired, requirePermission } = require("../middleware/auth");
const { getAnalytics } = require("../controllers/analyticsController");

const router = express.Router();

router.get("/", authRequired, requirePermission("view_analytics"), getAnalytics);

module.exports = router;
