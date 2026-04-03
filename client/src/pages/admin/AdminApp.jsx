import React, { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AdminContext } from "./AdminContext.js";
import { apiFetch, uploadImage } from "../../api.js";

function AdminApp() {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("aaha_user");
    return raw ? JSON.parse(raw) : null;
  });
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [whatsappNumber, setWhatsappNumber] = useState("");

  const [newCategory, setNewCategory] = useState({ name: "", image: "" });
  const [newProduct, setNewProduct] = useState({
    title: "",
    description: "",
    price: "",
    weight: "",
    brand: "",
    stock: "",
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

  const navigate = useNavigate();
  const location = useLocation();

  const categoryMap = useMemo(() => {
    const map = new Map();
    categories.forEach((cat) => map.set(cat.id, cat.name));
    return map;
  }, [categories]);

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
      navigate("/admin/dashboard", { replace: true });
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

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  useEffect(() => {
    if (user && location.pathname === "/admin") {
      navigate("/admin/dashboard", { replace: true });
    }
  }, [user, location.pathname, navigate]);

  useEffect(() => {
    setSidebarOpen(true);
  }, [location.pathname]);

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
        stock: newProduct.stock === "" ? 0 : Number(newProduct.stock),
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
      setNewProduct({
        title: "",
        description: "",
        price: "",
        weight: "",
        brand: "",
        stock: "",
        category: "",
        images: "",
        videos: ""
      });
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
      <div className="auth-shell">
        <div className="auth-card">
          <div className="auth-brand">AAHA Admin</div>
          <h2>Welcome back</h2>
          <p className="muted">Sign in to manage your store and operations.</p>
          {message && <div className="notice section">{message}</div>}
          <form onSubmit={handleLogin}>
            <div className="section">
              <label className="label">Username</label>
              <input
                className="input"
                placeholder="admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div className="section">
              <label className="label">Password</label>
              <div className="password-row">
                <input
                  className="input"
                  placeholder="Password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              </div>
            </div>
            <button className="button" type="submit">
              Sign in
            </button>
          </form>
        </div>
      </div>
    );
  }

  const ctx = {
    user,
    message,
    setMessage,
    categories,
    products,
    analytics,
    whatsappNumber,
    setWhatsappNumber,
    newCategory,
    setNewCategory,
    newProduct,
    setNewProduct,
    imageUploads,
    uploadImages,
    newUser,
    setNewUser,
    categoryMap,
    createCategory,
    createProduct,
    createUser,
    updateWhatsapp,
    reload: loadData
  };

  return (
    <AdminContext.Provider value={ctx}>
      <div className={`admin-shell ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}>
        <div
          className={`sidebar-backdrop ${sidebarOpen ? "visible" : ""}`}
          onClick={() => setSidebarOpen(false)}
          aria-hidden={!sidebarOpen}
        />
        <div className="admin-layout">
          <aside className={`sidebar ${sidebarOpen ? "open" : "collapsed"}`}>
            <div className="sidebar-top">
              <button
                type="button"
                className="icon-button sidebar-toggle sidebar-toggle-mobile"
                onClick={() => setSidebarOpen((open) => !open)}
                aria-label={sidebarOpen ? "Collapse menu" : "Open menu"}
                aria-expanded={sidebarOpen}
              >
                <span className="hamburger-lines" />
              </button>
              <div className="sidebar-brand">AAHA Admin</div>
            </div>
            <nav className="sidebar-nav">
              <NavLink to="/admin/dashboard">Dashboard</NavLink>
              <NavLink to="/admin/whatsapp">WhatsApp</NavLink>
              <NavLink to="/admin/categories">Categories</NavLink>
              <NavLink to="/admin/products">Products</NavLink>
              <NavLink to="/admin/users">Users</NavLink>
              <NavLink to="/admin/analytics">Analytics</NavLink>
            </nav>
            <div className="sidebar-footer">
              <div className="user-pill">{user.name}</div>
              <button className="ghost" onClick={logout}>
                Logout
              </button>
            </div>
          </aside>
          <section className="admin-content">
            <header className="content-header">
              <div className="content-header-main">
                <button
                  type="button"
                  className="icon-button sidebar-toggle"
                  onClick={() => setSidebarOpen((open) => !open)}
                  aria-label={sidebarOpen ? "Collapse menu" : "Open menu"}
                  aria-expanded={sidebarOpen}
                >
                  <span className="hamburger-lines" />
                </button>
                <div>
                  <div className="eyebrow">Operations</div>
                  <h1>Control Center</h1>
                </div>
              </div>
              <button className="ghost" onClick={loadData}>
                Refresh
              </button>
            </header>
            {message && <div className="notice section">{message}</div>}
            <Outlet />
          </section>
        </div>
      </div>
    </AdminContext.Provider>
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

export default AdminApp;
