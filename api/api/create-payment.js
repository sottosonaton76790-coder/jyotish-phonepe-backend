export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const { name, phone, packageType, slot } = req.body;
    const amountInPaise = packageType === "1000" ? 100000 : 50100;
    const merchantOrderId = "JUK" + Date.now() + Math.floor(Math.random() * 1000);
    const host = req.headers.host;

    // 1. Get OAuth Authorization Token from PhonePe V2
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

    if (!tokenData.access_token) {
      return res.status(400).json({ error: "PhonePe Auth Failed", details: tokenData });
    }

    // 2. Create Standard Checkout V2 Payment Session
    const redirectUrl = `https://${host}/api/verify-payment?orderId=${merchantOrderId}&name=${encodeURIComponent(name || "Client")}&pkg=${packageType}&slot=${encodeURIComponent(slot || "Next Available")}`;

    const payRes = await fetch("https://api.phonepe.com/apis/pg/checkout/v2/pay", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `O-Bearer ${tokenData.access_token}`
      },
      body: JSON.stringify({
        merchantOrderId,
        amount: amountInPaise,
        paymentFlow: {
          type: "PG_CHECKOUT",
          message: packageType === "1000" ? "Astrological Solution & Consultancy" : "Tantra Kriya Consultation",
          merchantUrls: { redirectUrl }
        }
      })
    });

    const payData = await payRes.json();
    if (payData.redirectUrl) {
      return res.status(200).json({
        checkoutUrl: payData.redirectUrl,
        merchantOrderId
      });
    } else {
      return res.status(400).json({ error: "PhonePe Checkout Failed", details: payData });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}