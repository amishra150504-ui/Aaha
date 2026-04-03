function generateWhatsAppMessage(cartItems, totals) {
  let message = "Hello Aaha,\n\nI want to order:\n\n";

  cartItems.forEach((item, index) => {
    const lineTotal = Number(item.price || 0) * Number(item.quantity || 0);
    message += `${index + 1}. ${item.name} - Qty: ${item.quantity} - Rs ${lineTotal}\n`;
  });

  message += `\nSubtotal: Rs ${totals.subtotal}`;
  message += `\nDelivery: Rs ${totals.delivery_charge}`;
  message += `\nTotal: Rs ${totals.total}`;
  message += "\n\nPlease confirm.";

  return encodeURIComponent(message);
}

module.exports = { generateWhatsAppMessage };
