import React, { useEffect, useState } from "react";
import { apiFetch } from "../api.js";

function StaffPage() {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("aaha_user");
    return raw ? JSON.parse(raw) : null;
  });
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [analytics, setAnalytics] = useState(null);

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
      const data = await Promise.all([
        apiFetch("/api/products"),
        apiFetch("/api/categories")
      ]);
      setProducts(data[0]);
      setCategories(data[1]);

      if (user?.permissions?.view_orders) {
        const orderData = await apiFetch("/api/orders");
        setOrders(orderData);
      }

      if (user?.permissions?.view_analytics) {
        const analyticsData = await apiFetch("/api/analytics?range=weekly");
        setAnalytics(analyticsData);
      }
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

  if (!user) {
    return (
      <div className="card" style={{ maxWidth: 420 }}>
        <h2>Staff Login</h2>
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
        <h2>Staff Dashboard</h2>
        <button className="button secondary" onClick={logout}>
          Logout
        </button>
      </div>

      {message && <div className="notice section">{message}</div>}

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

      <div className="card section">
        <h3>Categories</h3>
        <ul>
          {categories.map((cat) => (
            <li key={cat._id}>{cat.name}</li>
          ))}
        </ul>
      </div>

      {user.permissions?.view_orders && (
        <div className="card section">
          <h3>Orders</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Created</th>
                <th>Total</th>
                <th>Items</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order._id}>
                  <td>{new Date(order.createdAt).toLocaleString()}</td>
                  <td>Rs {order.total_amount}</td>
                  <td>{order.items.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {user.permissions?.view_analytics && (
        <div className="card section">
          <h3>Analytics (Weekly)</h3>
          {analytics ? (
            <div>
              <p>Total Sales: Rs {analytics.totals.totalSales}</p>
              <p>Total Orders: {analytics.totals.totalOrders}</p>
            </div>
          ) : (
            <p>No data.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default StaffPage;
