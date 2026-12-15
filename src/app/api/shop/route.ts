import { prisma as db } from "@/lib/prisma";
import { gateway } from "@/lib/cashfree";
import { enabled } from "@/app/business-kit/offer";
import { settleShop, ticket } from "@/lib/shop";
import { randomUUID } from "node:crypto";

const error = (error: string, status = 400) =>
  Response.json({ error }, { status });
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams,
    id = q.get("id") || "";
  if (
    !process.env.KIT_SECRET ||
    !/^shop_[a-f0-9]{32}$/.test(id) ||
    q.get("key") !== ticket(id)
  )
    return error("Invalid link", 403);
  const o = await db.shopOrder.findFirst({
    where: { id, paid: { not: null }, refunded: false },
    select: { file: true },
  });
  if (!o?.file) return error("Download unavailable", 404);
  return new Response(new Uint8Array(o.file.body), {
    headers: {
      "Content-Disposition": 'attachment; filename="' + o.file.name + '"',
      "Content-Type": "application/octet-stream",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(req: Request) {
  try {
    const f = await req.formData();
    const field = (name: string) => String(f.get(name) || "").trim();
    const productId = field("product");
    if (field("action") === "visit") {
      const p = await db.shopProduct.findFirst({
        where: { id: productId, active: true, affiliate: { not: null } },
      });
      if (!p?.affiliate) return error("Offer unavailable", 404);
      await db.shopProduct.update({
        where: { id: p.id },
        data: { clicks: { increment: 1 } },
      });
      return Response.redirect(p.affiliate, 303);
    }
    if (!enabled()) return error("Checkout is temporarily unavailable.", 503);
    if (field("action") === "confirm") {
      const id = field("order");
      if (!/^shop_[a-f0-9]{32}$/.test(id) || !(await settleShop(id)))
        return error(
          "Payment unconfirmed. If debited, check your email before paying again.",
          409,
        );
      return Response.json({ ok: true });
    }
    const p = await db.shopProduct.findFirst({
      where: { id: productId, active: true, affiliate: null },
    });
    if (!p || p.updatedAt.toISOString() !== field("version"))
      return error("This offer changed. Refresh the page.");
    const email = field("email").toLowerCase(),
      phone = field("phone");
    if (
      email.length > 254 ||
      !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ||
      !/^\d{10}$/.test(phone) ||
      !/[6-9]/.test(phone[0])
    )
      return error("Check your email and Indian mobile number.");
    let address = null;
    if (p.physical) {
      const parts = ["name", "street", "city", "state", "pin"].map(field);
      if (
        parts.some((v) => v.length < 2 || v.length > 200) ||
        !/^[1-9]\d{5}$/.test(parts[4])
      )
        return error("Complete the delivery address and six-digit PIN.");
      address = parts.join(", ") + ", India";
    } else if (!p.fileId) return error("Download unavailable");
    const id = "shop_" + randomUUID().replaceAll("-", "");
    const order = await gateway("orders", {
      order_id: id,
      order_currency: "INR",
      order_amount: p.amount / 100,
      customer_details: { customer_id: id, customer_phone: phone },
    });
    if (order.order_id !== id || !order.payment_session_id)
      return error("Could not start payment.");
    await db.shopOrder.create({
      data: {
        id,
        productId,
        title: p.title,
        amount: p.amount,
        email,
        phone,
        address,
        fileId: p.fileId,
      },
    });
    return Response.json({
      id,
      session: order.payment_session_id,
      mode: process.env.CASHFREE_MODE,
    });
  } catch {
    return error(
      "Could not connect. If debited, keep your payment reference and check your inbox.",
      503,
    );
  }
}
