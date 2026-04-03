import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api.js";
import { loadCart, saveCart, addToCart, updateQuantity } from "../cart.js";
import { calculateTotals, generateWhatsAppMessage } from "../pricing.js";

function MenuPage() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [activeCategory, setActiveCategory] = useState("");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState(loadCart());
  const [error, setError] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  useEffect(() => {
    async function load() {
      try {
        const [cats, prods, settings] = await Promise.all([
          apiFetch("/api/categories"),
          apiFetch("/api/products"),
          apiFetch("/api/settings/public")
        ]);
        setCategories(cats);
        setProducts(prods);
        setWhatsappNumber(settings.whatsappNumber || "");
      } catch (err) {
        setError(err.message);
      }
    }
    load();
  }, []);

  const categoryMap = useMemo(() => {
    const map = new Map();
    categories.forEach((cat) => map.set(cat.id, cat.name));
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    return products.filter((product) => {
      const matchCategory = activeCategory
        ? product.categoryId === activeCategory
        : true;
      const matchSearch = search
        ? product.title.toLowerCase().includes(search.toLowerCase())
        : true;
      return matchCategory && matchSearch;
    });
  }, [products, activeCategory, search]);

  const totals = calculateTotals(cart);

  function normalizePhone(value) {
    if (!value) return "";
    const trimmed = String(value).trim();
    if (!trimmed) return "";
    const plus = trimmed.startsWith("+") ? "+" : "";
    const digits = trimmed.replace(/\D/g, "");
    return `${plus}${digits}`;
  }

  async function placeOrder() {
    if (!cart.length) return;

    const phoneInput = window.prompt(
      "Enter customer WhatsApp number (optional). Example: 916370235055"
    );
    const customerPhone = normalizePhone(phoneInput);

    const today = new Date();
    const orderDate = today.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });

    let createdOrder = null;

    try {
      createdOrder = await apiFetch("/api/orders", {
        method: "POST",
        body: JSON.stringify({ items: cart, customerPhone })
      });
    } catch (err) {
      // Keep going to WhatsApp even if analytics save fails
    }

    if (!whatsappNumber) {
      setError("WhatsApp number is not configured yet.");
      return;
    }

    const message = generateWhatsAppMessage(cart, totals, {
      orderNumber: createdOrder?.dailyOrderNumber || "NA",
      customerPhone,
      orderDate
    });
    const url = `https://wa.me/${whatsappNumber}?text=${message}`;
    window.location.href = url;
  }

  return (
    <div>
      <div className="section">
        <div className="flex">
          <input
            className="input"
            placeholder="Search products"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input"
            value={activeCategory}
            onChange={(e) => setActiveCategory(e.target.value)}
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="notice section">{error}</div>}

      <div className="grid section">
        {filtered.map((product) => (
          <div key={product.id} className="card">
            <div className="badge">{categoryMap.get(product.categoryId) || "Uncategorized"}</div>
            {product.images && product.images[0] && (
              <img
                src={product.images[0]}
                alt={product.title}
                style={{ width: "100%", borderRadius: 6, marginTop: 8 }}
              />
            )}
            <h3>{product.title}</h3>
            <p>{product.description?.slice(0, 70) || "No description"}</p>
            <div className="flex">
              <strong>Rs {product.price}</strong>
              <button
                className="button secondary"
                onClick={() => setCart(addToCart([...cart], product))}
              >
                Add
              </button>
            </div>
            <div style={{ marginTop: 8 }}>
              <Link to={`/menu/product/${product.id}`}>View details</Link>
            </div>
          </div>
        ))}
      </div>

      <div className="card section">
        <h3>Cart</h3>
        {cart.length === 0 ? (
          <p>No items added.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Price</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {cart.map((item) => (
                <tr key={item.product_id}>
                  <td>{item.name}</td>
                  <td>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) =>
                        setCart(
                          updateQuantity([...cart], item.product_id, Number(e.target.value))
                        )
                      }
                    />
                  </td>
                  <td>Rs {item.price}</td>
                  <td>
                    <button
                      className="button secondary"
                      onClick={() =>
                        setCart(updateQuantity([...cart], item.product_id, 0))
                      }
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="section">
          <p>Subtotal: Rs {totals.subtotal}</p>
          <p>Delivery: Rs {totals.delivery_charge}</p>
          <p>
            <strong>Total: Rs {totals.total}</strong>
          </p>
        </div>

        <button className="button" onClick={placeOrder} disabled={!cart.length}>
          Place Order on WhatsApp
        </button>
      </div>
    </div>
  );
}

export default MenuPage;
