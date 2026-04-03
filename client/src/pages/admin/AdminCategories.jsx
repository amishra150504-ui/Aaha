import React from "react";
import { useAdmin } from "./AdminContext.js";

function AdminCategories() {
  const { categories, newCategory, setNewCategory, createCategory } = useAdmin();

  return (
    <div className="grid-2">
      <div className="card">
        <h3>Create Category</h3>
        <div className="form-stack">
          <input
            className="input"
            placeholder="Category name"
            value={newCategory.name}
            onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
          />
          <input
            className="input"
            placeholder="Image URL"
            value={newCategory.image}
            onChange={(e) => setNewCategory({ ...newCategory, image: e.target.value })}
          />
          <button className="button" onClick={createCategory}>
            Save Category
          </button>
        </div>
      </div>
      <div className="card">
        <h3>All Categories</h3>
        <div className="list">
          {categories.map((cat) => (
            <div key={cat.id} className="list-item">
              <div>
                <div className="title">{cat.name}</div>
                <div className="muted small">{cat.image || "No image"}</div>
              </div>
              <span className="pill">Active</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default AdminCategories;
