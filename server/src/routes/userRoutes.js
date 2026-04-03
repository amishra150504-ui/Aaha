const express = require("express");
const { authRequired, requireAdmin } = require("../middleware/auth");
const {
  listUsers,
  createUser,
  updateUser,
  deleteUser
} = require("../controllers/userController");

const router = express.Router();

router.use(authRequired, requireAdmin);
router.get("/", listUsers);
router.post("/", createUser);
router.put("/:id", updateUser);
router.delete("/:id", deleteUser);

module.exports = router;
