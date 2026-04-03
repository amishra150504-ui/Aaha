const express = require("express");
const { authRequired, requireSuperOrPermission, requireSuperOrAny } = require("../middleware/auth");
const { createOrder, listOrders, updateOrder, deleteOrder } = require("../controllers/orderController");

const router = express.Router();

router.post("/", createOrder);
router.get("/", authRequired, requireSuperOrAny(["view_orders", "manage_orders"]), listOrders);
router.patch("/:id", authRequired, requireSuperOrPermission("manage_orders"), updateOrder);
router.delete("/:id", authRequired, requireSuperOrPermission("manage_orders"), deleteOrder);

module.exports = router;
