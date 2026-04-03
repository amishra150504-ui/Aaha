function calculateTotals(cartItems) {
  const subtotal = cartItems.reduce((sum, item) => {
    return sum + Number(item.price || 0) * Number(item.quantity || 0);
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

function generateWhatsAppMessage(cart, totals, meta = {}) {
  const {
    orderNumber,
    customerName,
    customerPhone,
    orderDate
  } = meta;

  const displayNumber = orderNumber ? `Order #${orderNumber}` : "Order";
  const dateLine = orderDate ? `Date: ${orderDate}` : "";
  const nameLine = customerName ? `Customer: ${customerName}` : "Customer: Guest";
  const phoneLine = customerPhone ? `Phone: ${customerPhone}` : "Phone: Not provided";

  let message = `AAHA ${displayNumber}\n${nameLine}\n${phoneLine}`;
  if (dateLine) message += `\n${dateLine}`;
  message += "\n\nItems:\n";

  cart.forEach((item, index) => {
    const lineTotal = Number(item.price || 0) * Number(item.quantity || 0);
    message += `${index + 1}) ${item.name} × ${item.quantity} — Rs ${lineTotal}\n`;
  });

  message += `\nSubtotal: Rs ${totals.subtotal}`;
  message += `\nDelivery: Rs ${totals.delivery_charge}`;
  message += `\nTotal: Rs ${totals.total}`;
  message += "\n\nPlease confirm the order number and share delivery address + payment mode.";

  return encodeURIComponent(message);
}

export { calculateTotals, generateWhatsAppMessage };
