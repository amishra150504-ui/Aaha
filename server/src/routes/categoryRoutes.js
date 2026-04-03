const express = require("express");
const { authRequired, requirePermission } = require("../middleware/auth");
const {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory
} = require("../controllers/categoryController");

const router = express.Router();

router.get("/", listCategories);
router.post("/", authRequired, requirePermission("manage_categories"), createCategory);
router.put("/:id", authRequired, requirePermission("manage_categories"), updateCategory);
router.delete("/:id", authRequired, requirePermission("manage_categories"), deleteCategory);

module.exports = router;
