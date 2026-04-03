const express = require("express");
const { authRequired, requireSuperOrPermission, requireSuperOrAny } = require("../middleware/auth");
const {
  listEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  startAttendance,
  endAttendance
} = require("../controllers/employeeController");

const router = express.Router();

router.get("/", authRequired, requireSuperOrAny(["manage_employees", "manage_money"]), listEmployees);
router.post("/", authRequired, requireSuperOrPermission("manage_employees"), createEmployee);
router.patch("/:id", authRequired, requireSuperOrPermission("manage_employees"), updateEmployee);
router.delete("/:id", authRequired, requireSuperOrPermission("manage_employees"), deleteEmployee);
router.post("/:id/start", authRequired, requireSuperOrPermission("manage_employees"), startAttendance);
router.post("/:id/end", authRequired, requireSuperOrPermission("manage_employees"), endAttendance);

module.exports = router;
