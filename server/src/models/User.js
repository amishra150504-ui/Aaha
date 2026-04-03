const mongoose = require("mongoose");

const permissionsSchema = new mongoose.Schema(
  {
    add_product: { type: Boolean, default: false },
    edit_product: { type: Boolean, default: false },
    delete_product: { type: Boolean, default: false },
    view_orders: { type: Boolean, default: false },
    view_analytics: { type: Boolean, default: false },
    manage_categories: { type: Boolean, default: false }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    phone: { type: String },
    passwordHash: { type: String },
    role: {
      type: String,
      enum: ["admin", "staff"],
      default: "staff"
    },
    permissions: { type: permissionsSchema, default: () => ({}) }
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
