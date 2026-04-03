function calculateTotals(cartItems) {
  const subtotal = cartItems.reduce((sum, item) => {
    const line = Number(item.price || 0) * Number(item.quantity || 0);
    return sum + line;
  }, 0);

  let delivery_charge = 0;
  if (subtotal < 100) delivery_charge = 40;
  else if (subtotal < 500) delivery_charge = 20;

  return {
    subtotal,
    delivery_charge,
    total: subtotal + delivery_charge
  };
}

module.exports = { calculateTotals };
