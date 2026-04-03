import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { apiFetch } from "../api.js";
import { loadCart, saveCart, addToCart } from "../cart.js";

function ProductDetailsPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState("");
  const [cart, setCart] = useState(loadCart());

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  useEffect(() => {
    async function load() {
      try {
        const data = await apiFetch(`/api/products/${id}`);
        setProduct(data);
      } catch (err) {
        setError(err.message);
      }
    }
    load();
  }, [id]);

  if (error) return <div className="notice">{error}</div>;
  if (!product) return <div>Loading...</div>;

  return (
    <div className="card">
      <Link to="/menu">Back to menu</Link>
      <h2>{product.title}</h2>
      <p>{product.description || "No description"}</p>
      <p>
        <strong>Price:</strong> Rs {product.price}
      </p>
      <div className="flex">
        {product.weight && <span className="badge">Weight: {product.weight}</span>}
        {product.brand && <span className="badge">Brand: {product.brand}</span>}
        {product.type && <span className="badge">Type: {product.type}</span>}
      </div>

      {product.images && product.images.length > 0 && (
        <div className="section">
          <strong>Images:</strong>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))" }}>
            {product.images.map((img, idx) => (
              <img
                key={`${img}-${idx}`}
                src={img}
                alt={product.title}
                style={{ width: "100%", borderRadius: 6 }}
              />
            ))}
          </div>
        </div>
      )}

      {product.videos && product.videos.length > 0 && (
        <div className="section">
          <strong>Videos:</strong>
          <ul>
            {product.videos.map((vid, idx) => (
              <li key={`${vid}-${idx}`}>{vid}</li>
            ))}
          </ul>
        </div>
      )}

      <button
        className="button"
        onClick={() => setCart(addToCart([...cart], product))}
      >
        Add to cart
      </button>
    </div>
  );
}

export default ProductDetailsPage;
