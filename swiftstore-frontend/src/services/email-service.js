
const EMAIL_CONFIG = {
  serviceId: "service_b43f5e4",
  templateId: "template_1coemwo",
  publicKey: "AVjok_FTce07UjDJ9h-aE"
};

let initialized = false;

export async function sendOrderConfirmation(order, customerEmail) {

  if (!window.emailjs) {
    throw new Error("EmailJS SDK not loaded");
  }

  if (!initialized) {
    window.emailjs.init({
      publicKey: EMAIL_CONFIG.publicKey
    });
    initialized = true;
  }

  const templateParams = {
    to_email: customerEmail,
    customer_name: order.name,
    order_id: order.id,
    shop_name: order.shopName || "SwiftStore Partner Shop",
    total_amount: `₹${order.total}`,
    payment_method: "Cash on Delivery",
    delivery_address: order.address,
    order_status: "Order Placed",
    message:
      "Thank you for shopping with SwiftStore! " +
      "Your order has been received."
  };

  return await window.emailjs.send(
    EMAIL_CONFIG.serviceId,
    EMAIL_CONFIG.templateId,
    templateParams
  );
}
