const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String },
    price: { type: Number, required: true },
    weight: { type: String },
    brand: { type: String },
    type: { type: String },
    category: { type: mongoose.Schema.Types.ObjectId, ref: "Category" },
    images: [String],
    videos: [String],
    stock: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);
