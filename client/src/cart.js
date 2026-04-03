const CART_KEY = "aaha_cart";

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

function addToCart(cart, product, quantity = 1) {
  const existing = cart.find((item) => item.product_id === product.id);
  if (existing) {
    existing.quantity += quantity;
    return [...cart];
  }

  return [
    ...cart,
    {
      product_id: product.id,
      name: product.title,
      price: product.price,
      quantity,
      image: product.images && product.images[0]
    }
  ];
}

function updateQuantity(cart, productId, quantity) {
  if (quantity <= 0) {
    return cart.filter((item) => item.product_id !== productId);
  }
  return cart.map((item) =>
    item.product_id === productId ? { ...item, quantity } : item
  );
}

export { loadCart, saveCart, addToCart, updateQuantity };
