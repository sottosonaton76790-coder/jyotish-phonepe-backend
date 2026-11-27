export default async function handler(req, res) {
  const { orderId, name, pkg, slot } = req.query;

  try {
    // 1. Get OAuth Token
    const authParams = new URLSearchParams();
    authParams.append("client_id", process.env.PHONEPE_CLIENT_ID);
    authParams.append("client_version", process.env.PHONEPE_CLIENT_VERSION || "1");
    authParams.append("client_secret", process.env.PHONEPE_CLIENT_SECRET);
    authParams.append("grant_type", "client_credentials");

    const tokenRes = await fetch("https://api.phonepe.com/apis/identity-manager/v1/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: authParams.toString()
    });
    const tokenData = await tokenRes.json();

    // 2. Check Order Status from PhonePe V2
    const statusRes = await fetch(`https://api.phonepe.com/apis/pg/checkout/v2/order/${orderId}/status`, {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `O-Bearer ${tokenData.access_token}`
      }
    });
    const statusData = await statusRes.json();

    if (statusData.state === "COMPLETED") {
      const packageName = pkg === "1000"
        ? "Astrological Solution & Consultancy (₹1,000)"
        : "Tantra Kriya Consultation (₹501)";
      const phonepeRef = statusData.orderId || orderId;

      const waMessage =
        `Namaste Jyotish Uttam Kumar, my consultation payment is VERIFIED & COMPLETED!%0A` +
        `• Package: ${encodeURIComponent(packageName)}%0A` +
        `• PhonePe Order ID: ${encodeURIComponent(phonepeRef)}%0A` +
        `• Name: ${encodeURIComponent(name || "Client")}%0A` +
        `• Preferred Slot: ${encodeURIComponent(slot || "Next Available")}`;

      return res.redirect(302, `https://wa.me/916295499486?text=${waMessage}`);
    } else {
      return res.status(400).send(
        "<h2>Payment Not Completed or Failed. Please return to the Jyotish Uttam Kumar app and try again.</h2>"
      );
    }
  } catch (err) {
    return res.status(500).send("<h2>Verification Error. Please contact +91 62954 99486.</h2>");
  }
}