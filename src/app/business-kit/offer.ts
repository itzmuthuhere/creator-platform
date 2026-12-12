export function offer(src: unknown) {
  const source =
    typeof src === "string" &&
    ["reel", "bio", "group", "fb", "whatsapp"].includes(src)
      ? src
      : "web";
  const price = Number(
    process.env["KIT_PRICE_" + source.toUpperCase()] ||
      process.env.KIT_PRICE ||
      199,
  );
  if (!Number.isSafeInteger(price) || price < 1 || price > 100000)
    throw Error("Check kit price");
  return { price, source };
}
export const editions = ["Tamil-Mix", "English", "Tamil"] as const;
export function enabled() {
  return (
    [
      "RAZORPAY_KEY_ID",
      "RAZORPAY_KEY_SECRET",
      "RAZORPAY_WEBHOOK_SECRET",
      "RESEND_API_KEY",
      "EMAIL_FROM",
      "DATABASE_URL",
      "KIT_SECRET",
    ].every((k) => !!process.env[k]) && process.env.KIT_SECRET!.length >= 32
  );
}
