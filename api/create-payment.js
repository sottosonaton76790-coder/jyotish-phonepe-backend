// api/create-payment.js (PhonePe V2 OAuth + Native Android SDK & Web Checkout)
export default async function handler(req, res) {
  // Allow your Hostinger Website, Android App & Preview to connect freely
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { name, phone, packageType, slot, sdkMode } = req.body || {};
    const amountInPaise = packageType === "1000" ? 100000 : 50100;
    const merchantOrderId = "JUK" + Date.now() + Math.floor(Math.random() * 1000);

    // Step 1: Get PhonePe V2 OAuth Token
    const tokenParams = new URLSearchParams();
    tokenParams.append("client_id", process.env.PHONEPE_CLIENT_ID);
    tokenParams.append("client_version", process.env.PHONEPE_CLIENT_VERSION || "1");
    tokenParams.append("client_secret", process.env.PHONEPE_CLIENT_SECRET);
    tokenParams.append("grant_type", "client_credentials");

    const tokenRes = await fetch("https://api.phonepe.com/apis/identity-manager/v1/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: tokenParams.toString()
    });

    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) {
      return res.status(400).json({ error: "PhonePe Auth Failed", details: tokenData });
    }

    const redirectUrl = `https://jyotish-phonepe-backend.vercel.app/api/verify-payment?orderId=${merchantOrderId}&name=${encodeURIComponent(name || "Client")}&pkg=${packageType}&slot=${encodeURIComponent(slot || "Next Available")}`;

    // Step 2A: If request is from Android Native SDK (sdkMode === true), generate V2 SDK Order Token
    if (sdkMode === true) {
      const sdkOrderRes = await fetch("https://api.phonepe.com/apis/pg/checkout/v2/sdk/order", {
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
            merchantUrls: { redirectUrl }
          }
        })
      });

      const sdkOrderData = await sdkOrderRes.json();
      if (sdkOrderData.orderId && sdkOrderData.token) {
        return res.status(200).json({
          orderId: sdkOrderData.orderId,
          token: sdkOrderData.token,
          merchantOrderId
        });
      } else {
        return res.status(400).json({ error: "PhonePe SDK Order Error", details: sdkOrderData });
      }
    }

    // Step 2B: Standard Web Checkout (For Hostinger Website — 100% unchanged)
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
      return res.status(400).json({ error: "PhonePe Checkout Error", details: payData });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
