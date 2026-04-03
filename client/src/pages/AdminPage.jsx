import React, { useEffect, useState } from "react";
import { apiFetch, uploadImage } from "../api.js";

function AdminPage() {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("aaha_user");
    return raw ? JSON.parse(raw) : null;
  });
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [whatsappNumber, setWhatsappNumber] = useState("");

  const [newCategory, setNewCategory] = useState({ name: "", image: "" });
  const [newProduct, setNewProduct] = useState({
    title: "",
    description: "",
    price: "",
    category: "",
    images: "",
    videos: ""
  });
  const [imageUploads, setImageUploads] = useState([]);
  const [newUser, setNewUser] = useState({
    role: "staff",
    username: "",
    name: "",
    password: "",
    permissions: {
      add_product: false,
      edit_product: false,
      delete_product: false,
      view_orders: false,
      view_analytics: false,
      manage_categories: false
    }
  });

  async function handleLogin(e) {
    e.preventDefault();
    setMessage("");
    try {
      const data = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password })
      });
      localStorage.setItem("aaha_token", data.token);
      localStorage.setItem("aaha_user", JSON.stringify(data.user));
      setUser(data.user);
      setUsername("");
      setPassword("");
    } catch (err) {
      setMessage(err.message);
    }
  }

  function logout() {
    localStorage.removeItem("aaha_token");
    localStorage.removeItem("aaha_user");
    setUser(null);
  }

  async function loadData() {
    try {
      const [cats, prods, analyticsData, settings] = await Promise.all([
        apiFetch("/api/categories"),
        apiFetch("/api/products"),
        apiFetch("/api/analytics?range=monthly"),
        apiFetch("/api/settings/public")
      ]);
      setCategories(cats);
      setProducts(prods);
      setAnalytics(analyticsData);
      setWhatsappNumber(settings.whatsappNumber || "");
    } catch (err) {
      setMessage(err.message);
    }
  }

  const categoryMap = React.useMemo(() => {
    const map = new Map();
    categories.forEach((cat) => map.set(cat.id, cat.name));
    return map;
  }, [categories]);

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  async function createCategory() {
    setMessage("");
    try {
      await apiFetch("/api/categories", {
        method: "POST",
        body: JSON.stringify(newCategory)
      });
      setNewCategory({ name: "", image: "" });
      await loadData();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function uploadImages(files) {
    const uploads = [];
    for (const file of files) {
      const base64Data = await toBase64(file);
      const result = await uploadImage(base64Data);
      uploads.push(result.url);
    }
    setImageUploads((prev) => [...prev, ...uploads]);
  }

  async function createProduct() {
    setMessage("");
    try {
      const payload = {
        ...newProduct,
        price: Number(newProduct.price),
        images: [
          ...imageUploads,
          ...(newProduct.images
            ? newProduct.images.split(",").map((s) => s.trim()).filter(Boolean)
            : [])
        ],
        videos: newProduct.videos
          ? newProduct.videos.split(",").map((s) => s.trim()).filter(Boolean)
          : []
      };
      await apiFetch("/api/products", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      setNewProduct({ title: "", description: "", price: "", category: "", images: "", videos: "" });
      setImageUploads([]);
      await loadData();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function createUser() {
    setMessage("");
    try {
      const payload = {
        username: newUser.username,
        name: newUser.name,
        password: newUser.password,
        role: newUser.role,
        permissions: newUser.permissions
      };
      await apiFetch("/api/users", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      setNewUser({
        role: "staff",
        username: "",
        name: "",
        password: "",
        permissions: {
          add_product: false,
          edit_product: false,
          delete_product: false,
          view_orders: false,
          view_analytics: false,
          manage_categories: false
        }
      });
      await loadData();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function updateWhatsapp() {
    setMessage("");
    try {
      const payload = { whatsappNumber };
      await apiFetch("/api/settings/whatsapp", {
        method: "PUT",
        body: JSON.stringify(payload)
      });
      await loadData();
      setMessage("WhatsApp number updated.");
    } catch (err) {
      setMessage(err.message);
    }
  }

  if (!user) {
    return (
      <div className="card" style={{ maxWidth: 420 }}>
        <h2>Admin Login</h2>
        {message && <div className="notice section">{message}</div>}
        <form onSubmit={handleLogin}>
          <div className="section">
            <input
              className="input"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div className="section">
            <div className="flex">
              <input
                className="input"
                placeholder="Password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="button secondary"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>
          <button className="button" type="submit">
            Sign in
          </button>
        </form>
      </div>
    );
  }

  return (
    <div>
      <div className="section flex">
        <h2>Admin Dashboard</h2>
        <button className="button secondary" onClick={logout}>
          Logout
        </button>
      </div>

      {message && <div className="notice section">{message}</div>}

      <div className="grid section">
        <div className="card">
          <h3>WhatsApp Number</h3>
          <input
            className="input"
            placeholder="e.g. 911234567890"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
          />
          <button className="button" onClick={updateWhatsapp} style={{ marginTop: 8 }}>
            Update Number
          </button>
        </div>

        <div className="card">
          <h3>Create Category</h3>
          <input
            className="input"
            placeholder="Name"
            value={newCategory.name}
            onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
          />
          <input
            className="input"
            placeholder="Image URL"
            value={newCategory.image}
            onChange={(e) => setNewCategory({ ...newCategory, image: e.target.value })}
            style={{ marginTop: 8 }}
          />
          <button className="button" onClick={createCategory} style={{ marginTop: 8 }}>
            Save Category
          </button>
        </div>

        <div className="card">
          <h3>Create Product</h3>
          <input
            className="input"
            placeholder="Title"
            value={newProduct.title}
            onChange={(e) => setNewProduct({ ...newProduct, title: e.target.value })}
          />
          <input
            className="input"
            placeholder="Description"
            value={newProduct.description}
            onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
            style={{ marginTop: 8 }}
          />
          <input
            className="input"
            placeholder="Price"
            type="number"
            value={newProduct.price}
            onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
            style={{ marginTop: 8 }}
          />
          <select
            className="input"
            value={newProduct.category}
            onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
            style={{ marginTop: 8 }}
          >
            <option value="">Select category</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Images (comma separated URLs)"
            value={newProduct.images}
            onChange={(e) => setNewProduct({ ...newProduct, images: e.target.value })}
            style={{ marginTop: 8 }}
          />
          <div style={{ marginTop: 8 }}>
            <input
              type="file"
              multiple
              accept="image/*"
              onChange={(e) => uploadImages(e.target.files)}
            />
            {imageUploads.length > 0 && (
              <div style={{ marginTop: 6 }}>
                Uploaded: {imageUploads.length} image(s)
              </div>
            )}
          </div>
          <input
            className="input"
            placeholder="Videos (comma separated URLs)"
            value={newProduct.videos}
            onChange={(e) => setNewProduct({ ...newProduct, videos: e.target.value })}
            style={{ marginTop: 8 }}
          />
          <button className="button" onClick={createProduct} style={{ marginTop: 8 }}>
            Save Product
          </button>
        </div>

        <div className="card">
          <h3>User Management</h3>
          <select
            className="input"
            value={newUser.role}
            onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
          >
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
          <input
            className="input"
            placeholder="Username"
            value={newUser.username}
            onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
            style={{ marginTop: 8 }}
          />
          <input
            className="input"
            placeholder="Name"
            value={newUser.name}
            onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
            style={{ marginTop: 8 }}
          />
          <input
            className="input"
            placeholder="Password"
            type="password"
            value={newUser.password}
            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
            style={{ marginTop: 8 }}
          />
          <div style={{ marginTop: 8 }}>
            <label>
              <input
                type="checkbox"
                checked={newUser.permissions.add_product}
                onChange={(e) =>
                  setNewUser({
                    ...newUser,
                    permissions: { ...newUser.permissions, add_product: e.target.checked }
                  })
                }
              />
              Add Product
            </label>
          </div>
          <div>
            <label>
              <input
                type="checkbox"
                checked={newUser.permissions.edit_product}
                onChange={(e) =>
                  setNewUser({
                    ...newUser,
                    permissions: { ...newUser.permissions, edit_product: e.target.checked }
                  })
                }
              />
              Edit Product
            </label>
          </div>
          <div>
            <label>
              <input
                type="checkbox"
                checked={newUser.permissions.delete_product}
                onChange={(e) =>
                  setNewUser({
                    ...newUser,
                    permissions: { ...newUser.permissions, delete_product: e.target.checked }
                  })
                }
              />
              Delete Product
            </label>
          </div>
          <div>
            <label>
              <input
                type="checkbox"
                checked={newUser.permissions.view_orders}
                onChange={(e) =>
                  setNewUser({
                    ...newUser,
                    permissions: { ...newUser.permissions, view_orders: e.target.checked }
                  })
                }
              />
              View Orders
            </label>
          </div>
          <div>
            <label>
              <input
                type="checkbox"
                checked={newUser.permissions.view_analytics}
                onChange={(e) =>
                  setNewUser({
                    ...newUser,
                    permissions: { ...newUser.permissions, view_analytics: e.target.checked }
                  })
                }
              />
              View Analytics
            </label>
          </div>
          <div>
            <label>
              <input
                type="checkbox"
                checked={newUser.permissions.manage_categories}
                onChange={(e) =>
                  setNewUser({
                    ...newUser,
                    permissions: { ...newUser.permissions, manage_categories: e.target.checked }
                  })
                }
              />
              Manage Categories
            </label>
          </div>
          <button className="button" onClick={createUser} style={{ marginTop: 8 }}>
            Save User
          </button>
        </div>
      </div>

      <div className="card section">
        <h3>Analytics (Monthly)</h3>
        {analytics ? (
          <div>
            <p>Total Sales: Rs {analytics.totals.totalSales}</p>
            <p>Total Orders: {analytics.totals.totalOrders}</p>
            <p>
              Highest Selling: {analytics.highestSelling ? analytics.highestSelling.name : "-"}
            </p>
            <p>
              Lowest Selling: {analytics.lowestSelling ? analytics.lowestSelling.name : "-"}
            </p>
          </div>
        ) : (
          <p>No data.</p>
        )}
      </div>

      <div className="card section">
        <h3>Products</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Price</th>
              <th>Category</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>{p.title}</td>
                <td>Rs {p.price}</td>
                <td>{categoryMap.get(p.categoryId) || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function toBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

export default AdminPage;
