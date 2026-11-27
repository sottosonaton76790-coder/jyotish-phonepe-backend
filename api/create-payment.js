import crypto from "crypto";

export default async function handler(req, res) {
  const { txnId, name, pkg, slot } = req.query;
  const merchantId = process.env.PHONEPE_MERCHANT_ID;
  const saltKey = process.env.PHONEPE_SALT_KEY;
  const saltIndex = process.env.PHONEPE_SALT_INDEX || "1";

  const path = `/pg/v1/status/${merchantId}/${txnId}`;
  const sha256 = crypto.createHash("sha256").update(path + saltKey).digest("hex");
  const xVerify = `${sha256}###${saltIndex}`;

  const statusRes = await fetch(`https://api.phonepe.com/apis/hermes${path}`, {
    headers: {
      "Content-Type": "application/json",
      "X-VERIFY": xVerify,
      "X-MERCHANT-ID": merchantId
    }
  });

  const statusData = await statusRes.json();

  if (statusData.success && statusData.code === "PAYMENT_SUCCESS") {
    const packageName = pkg === "1000"
      ? "Astrological Solution & Consultancy (₹1,000)"
      : "Tantra Kriya Consultation (₹501)";
    const phonepeRef = statusData.data?.transactionId || txnId;

    const waMessage =
      `Namaste Jyotish Uttam Kumar, my consultation payment is VERIFIED & COMPLETED!%0A` +
      `• Package: ${encodeURIComponent(packageName)}%0A` +
      `• PhonePe Ref ID: ${encodeURIComponent(phonepeRef)}%0A` +
      `• Name: ${encodeURIComponent(name || "Client")}%0A` +
      `• Preferred Slot: ${encodeURIComponent(slot || "Next Available")}`;

    return res.redirect(302, `https://wa.me/916295499486?text=${waMessage}`);
  } else {
    return res.status(400).send(
      "<h2>Payment Not Completed or Failed. Please return to the Jyotish Uttam Kumar app and try again.</h2>"
    );
  }
}