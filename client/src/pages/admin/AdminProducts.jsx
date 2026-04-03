import React, { useMemo, useState } from "react";
import { useAdmin } from "./AdminContext.js";

function AdminProducts() {
  const {
    categories,
    products,
    categoryMap,
    newProduct,
    setNewProduct,
    imageUploads,
    uploadImages,
    createProduct
  } = useAdmin();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch = !search || `${product.title} ${product.brand || ""}`
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchesCategory =
        categoryFilter === "all" || product.categoryId === categoryFilter || product.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [categoryFilter, products, search]);

  const outOfStockCount = products.filter((product) => Number(product.stock || 0) <= 0).length;
  const lastSync = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  return (
    <div className="stack admin-products-page">
      <div className="card">
        <h3>Create Product</h3>
        <div className="form-grid">
          <input
            className="input"
            placeholder="Title"
            value={newProduct.title}
            onChange={(e) => setNewProduct({ ...newProduct, title: e.target.value })}
          />
          <input
            className="input"
            placeholder="Price"
            type="number"
            value={newProduct.price}
            onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
          />
          <input
            className="input"
            placeholder="Weight"
            value={newProduct.weight || ""}
            onChange={(e) => setNewProduct({ ...newProduct, weight: e.target.value })}
          />
          <input
            className="input"
            placeholder="Brand"
            value={newProduct.brand || ""}
            onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })}
          />
          <input
            className="input"
            placeholder="Stock"
            type="number"
            value={newProduct.stock ?? ""}
            onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })}
          />
          <select
            className="input"
            value={newProduct.category}
            onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
          >
            <option value="">Select category</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <input
            className="input product-form-span"
            placeholder="Description"
            value={newProduct.description}
            onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
          />
          <input
            className="input product-form-span"
            placeholder="Images (comma separated URLs)"
            value={newProduct.images}
            onChange={(e) => setNewProduct({ ...newProduct, images: e.target.value })}
          />
          <input
            className="input product-form-span"
            placeholder="Videos (comma separated URLs)"
            value={newProduct.videos}
            onChange={(e) => setNewProduct({ ...newProduct, videos: e.target.value })}
          />
          <div className="upload-box">
            <input
              type="file"
              multiple
              accept="image/*"
              onChange={(e) => uploadImages(e.target.files)}
            />
            <div className="muted small">Uploaded: {imageUploads.length} image(s)</div>
          </div>
          <button className="button" onClick={createProduct}>
            Save Product
          </button>
        </div>
      </div>

      <div className="card inventory-card">
        <div className="inventory-summary">
          <div className="inventory-stat">
            <div className="inventory-stat-label">Total Products</div>
            <div className="inventory-stat-value">{products.length}</div>
          </div>
          <div className="inventory-stat">
            <div className="inventory-stat-label">Out of Stock</div>
            <div className="inventory-stat-value">{outOfStockCount}</div>
          </div>
          <div className="inventory-stat">
            <div className="inventory-stat-label">Last Sync</div>
            <div className="inventory-stat-value">{lastSync}</div>
          </div>
        </div>

        <div className="inventory-toolbar">
          <div className="inventory-heading">
            <div>
              <h3>Added Products</h3>
              <div className="muted">Inventory overview with quick product details.</div>
            </div>
            <span className="live-pill">Live syncing</span>
          </div>

          <div className="inventory-controls">
            <input
              className="input"
              placeholder="Search products"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="input"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-shell">
          <table className="table inventory-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Brand</th>
                <th>Category</th>
                <th>Weight</th>
                <th>Price</th>
                <th>Stock</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product) => (
                <tr key={product.id}>
                  <td>
                    <div className="product-title-cell">
                      <span className="title">{product.title}</span>
                      <span className="muted small">{product.description || "No description"}</span>
                    </div>
                  </td>
                  <td>{product.brand || "-"}</td>
                  <td>{categoryMap.get(product.categoryId || product.category) || "-"}</td>
                  <td>{product.weight || "-"}</td>
                  <td>Rs {product.price}</td>
                  <td>
                    <span className={`stock-pill ${Number(product.stock || 0) > 0 ? "in-stock" : "out-stock"}`}>
                      {product.stock ?? 0}
                    </span>
                  </td>
                </tr>
              ))}
              {!filteredProducts.length && (
                <tr>
                  <td colSpan="6">
                    <div className="empty-state">No products match the current filters.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default AdminProducts;
