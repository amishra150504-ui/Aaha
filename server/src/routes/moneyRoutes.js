const express = require("express");
const { authRequired, requireSuperOrPermission } = require("../middleware/auth");
const { listMoney, createMoney, updateMoney, deleteMoney } = require("../controllers/moneyController");

const router = express.Router();

router.get("/", authRequired, requireSuperOrPermission("manage_money"), listMoney);
router.post("/", authRequired, requireSuperOrPermission("manage_money"), createMoney);
router.patch("/:id", authRequired, requireSuperOrPermission("manage_money"), updateMoney);
router.delete("/:id", authRequired, requireSuperOrPermission("manage_money"), deleteMoney);

module.exports = router;
