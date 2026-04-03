const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    product_id: String,
    name: String,
    price: Number,
    quantity: Number,
    image: String
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    items: [orderItemSchema],
    subtotal: Number,
    delivery_charge: Number,
    total_amount: Number,
    order_source: { type: String, default: "whatsapp" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
