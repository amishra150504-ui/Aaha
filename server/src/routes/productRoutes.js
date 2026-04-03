const express = require("express");
const { authRequired, requirePermission } = require("../middleware/auth");
const {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct
} = require("../controllers/productController");

const router = express.Router();

router.get("/", listProducts);
router.get("/:id", getProduct);
router.post("/", authRequired, requirePermission("add_product"), createProduct);
router.put("/:id", authRequired, requirePermission("edit_product"), updateProduct);
router.delete("/:id", authRequired, requirePermission("delete_product"), deleteProduct);

module.exports = router;
