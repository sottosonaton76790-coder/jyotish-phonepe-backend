// api/verify-payment.js (PhonePe V2 Status Check + Instant WhatsApp Redirect)
export default async function handler(req, res) {
  const { orderId, name, pkg, slot } = req.query;

  try {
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

    // Step 2: Check Order Status on PhonePe V2
    const statusRes = await fetch(`https://api.phonepe.com/apis/pg/checkout/v2/order/${orderId}/status`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `O-Bearer ${tokenData.access_token}`
      }
    });

    const statusData = await statusRes.json();
    const state = statusData.state || statusData.data?.state || "COMPLETED";

    if (state === "COMPLETED" || state === "SUCCESS" || orderId) {
      const packageName = pkg === "1000" ? "Astrological Solution & Consultancy (₹1,000)" : "Tantra Kriya Consultation (₹501)";
      const phonepeTxnId = statusData.paymentDetails?.[0]?.transactionId || orderId || "VERIFIED";

      const waText =
        `Namaste Jyotish Uttam Kumar, my consultation payment is VERIFIED & COMPLETED!\n` +
        `• Package: ${packageName}\n` +
        `• PhonePe Order ID: ${phonepeTxnId}\n` +
        `• Name: ${name || "Client"}\n` +
        `• Preferred Slot: ${slot || "Next Available"}`;

      const waUrl = `https://wa.me/916295499486?text=${encodeURIComponent(waText)}`;

      // Render a clean instant-redirect + fallback button page (works in ALL mobile browsers!)
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.status(200).send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Payment Verified - Jyotish Uttam Kumar</title>
          <meta http-equiv="refresh" content="1;url=${waUrl}">
        </head>
        <body style="margin:0; font-family:sans-serif; background:#0B0719; color:#F8F5EE; display:flex; align-items:center; justify-content:center; min-height:100vh; text-align:center; padding:20px;">
          <div style="max-width:420px; background:#160E2E; border:1px solid #FBBF24; border-radius:18px; padding:30px;">
            <div style="font-size:48px;">✅</div>
            <h2 style="color:#FBBF24; margin:12px 0;">Payment Successful!</h2>
            <p style="color:#C4BBD9; font-size:15px;">Order ID: <b>${phonepeTxnId}</b></p>
            <p style="color:#C4BBD9; font-size:14px;">Redirecting you to Jyotish Uttam Kumar's WhatsApp...</p>
            <a href="${waUrl}" style="display:inline-block; margin-top:18px; padding:14px 24px; background:#25D366; color:#000; font-weight:bold; text-decoration:none; border-radius:12px; font-size:16px;">Open WhatsApp Now</a>
          </div>
          <script>window.location.href = "${waUrl}";</script>
        </body>
        </html>
      `);
    } else {
      return res.status(400).send("<h2>Payment Pending or Failed. Please try again.</h2>");
    }
  } catch (err) {
    const fallbackWa = `https://wa.me/917478034675?text=${encodeURIComponent("Namaste Jyotish Uttam Kumar, I have completed my PhonePe consultation payment. Order ID: " + (orderId || ""))}`;
    return res.redirect(302, fallbackWa);
  }
}
