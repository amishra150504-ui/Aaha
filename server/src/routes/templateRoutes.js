const express = require("express");
const { authRequired, requireAdmin } = require("../middleware/auth");
const {
  listTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate
} = require("../controllers/templateController");

const router = express.Router();

router.get("/", authRequired, listTemplates);
router.post("/", authRequired, requireAdmin, createTemplate);
router.put("/:id", authRequired, requireAdmin, updateTemplate);
router.delete("/:id", authRequired, requireAdmin, deleteTemplate);

module.exports = router;
