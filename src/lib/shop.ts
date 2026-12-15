import { prisma as db } from "./prisma";
import { gateway } from "./cashfree";
import { sendEmail } from "./email";
import { createHmac } from "node:crypto";

export function ticket(id: string) {
  return createHmac("sha256", process.env.KIT_SECRET!)
    .update("shop-download:" + id)
    .digest("hex");
}
export async function receipt(id: string) {
  const o = await db.shopOrder.findFirst({
    where: { id, paid: { not: null }, refunded: false },
  });
  if (!o || o.sent) return;
  const url =
    new URL("/api/shop", process.env.NEXTAUTH_URL || "https://techpulzo.in")
      .href +
    "?id=" +
    id +
    "&key=" +
    ticket(id);
  const text =
    "Payment received for " +
    o.title +
    " (INR " +
    o.amount / 100 +
    "). Order " +
    id +
    ". " +
    (o.fileId
      ? "Keep your private download link safe. " + url
      : "We will ship to the address provided at checkout.");
  await sendEmail({
    to: o.email,
    subject: "Your TechPulzo order",
    text,
    html:
      "<p>" +
      text.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "</p>" +
      (o.fileId
        ? '<a href="' + url.replace("&", "&amp;") + '">Download purchase</a>'
        : ""),
  });
  await db.shopOrder.update({ where: { id }, data: { sent: new Date() } });
}
export async function settleShop(id: string) {
  const o = await db.shopOrder.findUnique({ where: { id } });
  if (!o || o.refunded) return false;
  if (!o.paid) {
    const order = await gateway("orders/" + id);
    if (
      order.order_id !== id ||
      order.order_status !== "PAID" ||
      order.order_currency !== "INR" ||
      Math.round(order.order_amount * 100) !== o.amount
    )
      return false;
    const payments = await gateway("orders/" + id + "/payments");
    const p = payments.find(
      (v: {
        order_id: string;
        payment_status: string;
        payment_currency: string;
        payment_amount: number;
      }) =>
        v.order_id === id &&
        v.payment_status === "SUCCESS" &&
        v.payment_currency === "INR" &&
        Math.round(v.payment_amount * 100) === o.amount,
    );
    if (!p?.cf_payment_id) return false;
    const updated = await db.shopOrder.updateMany({
      where: { id, paid: null, refunded: false },
      data: { paid: new Date(), payment: String(p.cf_payment_id) },
    });
    if (!updated.count)
      return !!(await db.shopOrder.findFirst({
        where: { id, paid: { not: null }, refunded: false },
      }));
  }
  await receipt(id);
  return true;
}
// Called only after signature validation by the shared Cashfree webhook.
export async function shopEvent(
  id: string,
  e: { type: string; data?: { refund?: { refund_status: string } } },
) {
  if (e.data?.refund?.refund_status === "SUCCESS") {
    const rows = await gateway("orders/" + id + "/refunds");
    const total = rows
      .filter(
        (r: { order_id: string; refund_status: string }) =>
          r.order_id === id && r.refund_status === "SUCCESS",
      )
      .reduce(
        (n: number, r: { refund_amount: number }) =>
          n + Math.round(r.refund_amount * 100),
        0,
      );
    await db.shopOrder.updateMany({
      where: { id, amount: { lte: total } },
      data: { refunded: true },
    });
  } else if (e.type === "PAYMENT_SUCCESS_WEBHOOK" && !(await settleShop(id))) {
    if (!(await db.shopOrder.findFirst({ where: { id, refunded: true } })))
      return new Response(null, { status: 503 });
  }
  return Response.json({ ok: true });
}
