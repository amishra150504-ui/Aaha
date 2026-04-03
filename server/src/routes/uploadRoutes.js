const express = require("express");
const { authRequired, requireAnyPermission } = require("../middleware/auth");
const { uploadImage, getUploadSignature } = require("../controllers/uploadController");

const router = express.Router();

router.post(
  "/",
  authRequired,
  requireAnyPermission(["add_product", "edit_product", "manage_categories"]),
  uploadImage
);
router.post(
  "/signature",
  authRequired,
  requireAnyPermission(["add_product", "edit_product", "manage_categories"]),
  getUploadSignature
);

module.exports = router;
