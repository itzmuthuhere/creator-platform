import { NextRequest, NextResponse } from "next/server";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { readFile, access } from "node:fs/promises";
import { join } from "node:path";
import { prisma as db } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { offer, editions, enabled } from "../../business-kit/offer";
const file = (name: string) =>
  join(process.cwd(), "data", "business-kit", name + ".zip");
const mac = (value: string, key = process.env.KIT_SECRET!) =>
  createHmac("sha256", key).update(value).digest("hex");
const same = (a: string, b: string) =>
  typeof b === "string" &&
  Buffer.byteLength(b) === a.length &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));
function result(error = "", status = 400) {
  return NextResponse.json(error ? { error } : { ok: true }, {
    status: error ? status : 200,
  });
}
const unavailable = () =>
  result("Checkout is temporarily unavailable. Please try again later.", 503);
async function gateway(path: string, body?: object) {
  const auth = Buffer.from(
    process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET,
  ).toString("base64");
  const r = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: {
      Authorization: "Basic " + auth,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error("Payment provider unavailable");
  return r.json();
}
async function owned(email: string) {
  const [row] = await db.$queryRaw<
    { id: string }[]
  >`SELECT id FROM "KitOrder" WHERE email=${email} AND paid IS NOT NULL AND NOT refunded ORDER BY paid DESC LIMIT 1`;
  return row?.id;
}
async function session(req: NextRequest) {
  const [id, time, sig] = (req.cookies.get("kit_access")?.value || "").split(
    ".",
  );
  if (
    !process.env.KIT_SECRET ||
    !(Number(time) > Date.now()) ||
    !same(mac("session:" + id + "." + time), sig)
  )
    return;
  const [row] = await db.$queryRaw<
    { id: string }[]
  >`SELECT id FROM "KitOrder" WHERE id=${id} AND paid IS NOT NULL AND NOT refunded`;
  return row?.id;
}
export async function GET(req: NextRequest) {
  const name = req.nextUrl.searchParams.get("book");
  if (!(await session(req)))
    return NextResponse.json({ access: false }, { status: 401 });
  if (!name)
    return NextResponse.json(
      { access: true },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  if (!editions.some((x) => x === name)) return result("Unknown edition");
  return new Response(new Uint8Array(await readFile(file(name))), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition":
        'attachment; filename="TechPulzo-' + name + '.zip"',
      "Cache-Control": "private, no-store",
    },
  });
}
async function code(email: string) {
  const otp = String(randomInt(100000, 1000000)),
    hash = mac(email + ":" + otp);
  const inserted =
    await db.$executeRaw`INSERT INTO "KitCode"(email,digest) VALUES (${email},${hash}) ON CONFLICT(email) DO UPDATE SET digest=excluded.digest,sent=now(),attempts=0 WHERE "KitCode".sent < now()-interval '60 seconds'`;
  if (!inserted) return;
  const text =
    "Your TechPulzo Business Kit code is " +
    otp +
    ". It expires in 5 minutes. Visit https://techpulzo.in/business-kit and choose Already purchased to return. Never share this code.";
  try {
    await sendEmail({
      to: email,
      subject: "Your TechPulzo download code",
      text,
      html: "<p>" + text + "</p>",
    });
  } catch {
    await db.$executeRaw`DELETE FROM "KitCode" WHERE email=${email} AND digest=${hash}`;
    throw Error("Mail unavailable");
  }
}
type Payment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  amount_refunded: number;
};
async function grant(p: Payment, notify: boolean) {
  if (p.status !== "captured" || p.currency !== "INR" || p.amount_refunded > 0)
    return result(
      "Payment pending. If debited, wait for your email. Do not pay again.",
      409,
    );
  const [row] = await db.$queryRaw<
    { email: string }[]
  >`UPDATE "KitOrder" SET payment=${p.id},paid=now() WHERE id=${p.order_id} AND amount=${p.amount}::integer AND NOT refunded AND paid IS NULL RETURNING email`;
  if (row) {
    await code(row.email);
    return result();
  }
  const [prior] = await db.$queryRaw<
    { email: string }[]
  >`SELECT email FROM "KitOrder" WHERE payment=${p.id} AND id=${p.order_id} AND NOT refunded AND paid IS NOT NULL`;
  if (!prior) return result("Payment could not be matched.", 409);
  if (
    notify ||
    !(
      await db.$queryRaw<
        unknown[]
      >`SELECT 1 FROM "KitCode" WHERE email=${prior.email}`
    ).length
  )
    await code(prior.email);
  return result();
}
export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    if (req.nextUrl.searchParams.has("webhook")) {
      const key = process.env.RAZORPAY_WEBHOOK_SECRET;
      if (
        !key ||
        !same(mac(raw, key), req.headers.get("x-razorpay-signature") || "")
      )
        return result("Invalid signature", 403);
      const event = JSON.parse(raw);
      if (event.event === "payment.captured") {
        const p = event.payload.payment.entity;
        if (!p.order_id) return result();
        const [known] = await db.$queryRaw<
          { id: string }[]
        >`SELECT id FROM "KitOrder" WHERE id=${p.order_id} AND NOT refunded`;
        if (!known) return result();
        return await grant(p, false);
      }
      if (event.event === "refund.processed") {
        const p = await gateway(
          "payments/" +
            encodeURIComponent(event.payload.refund.entity.payment_id),
        );
        if (p.amount_refunded >= p.amount && p.order_id)
          await db.$executeRaw`UPDATE "KitOrder" SET refunded=true WHERE id=${p.order_id} AND (payment IS NULL OR payment=${p.id})`;
      }
      return result();
    }
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      return result("Expected JSON");
    const b = JSON.parse(raw);
    if (b.action === "review") {
      const id = await session(req);
      if (!id) return result("Verify your email again.", 401);
      if (
        !Number.isInteger(b.rating) ||
        b.rating < 1 ||
        b.rating > 5 ||
        typeof b.review !== "string" ||
        !b.review.trim() ||
        b.review.length > 400
      )
        return result("Enter a rating and a short review.");
      await db.$executeRaw`UPDATE "KitOrder" SET rating=${b.rating}::integer, review=${b.review.trim()},approved=false WHERE id=${id}`;
      return result();
    }
    if (!enabled()) return unavailable();
    if (b.action === "confirm") {
      if (
        !/^pay_[a-zA-Z0-9]+$/.test(b.razorpay_payment_id) ||
        !same(
          mac(
            b.razorpay_order_id + "|" + b.razorpay_payment_id,
            process.env.RAZORPAY_KEY_SECRET,
          ),
          b.razorpay_signature,
        )
      )
        return result("Invalid payment confirmation", 403);
      const p = await gateway("payments/" + b.razorpay_payment_id);
      if (p.order_id !== b.razorpay_order_id) return result("Order mismatch");
      return await grant(p, true);
    }
    const email = String(b.email || "")
      .trim()
      .toLowerCase();
    if (email.length > 254 || !/^\S+@[^@\s]+\.[^@\s]+$/.test(email))
      return result("Enter a valid email.");
    if (b.action === "verify") {
      const id = await owned(email);
      const hash = mac(email + ":" + String(b.otp));
      const [hit] = await db.$queryRaw<
        { valid: boolean }[]
      >`UPDATE "KitCode" SET attempts=CASE WHEN digest=${hash} THEN 5 ELSE attempts+1 END WHERE email=${email} AND sent>now()-interval '5 minutes' AND attempts<5 RETURNING digest=${hash} AS valid`;
      if (!hit?.valid || !id)
        return result("Check your code or request a new one.");
      const token = id + "." + (Date.now() + 86400000);
      const res = result();
      res.cookies.set("kit_access", token + "." + mac("session:" + token), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/api/kit",
        maxAge: 86400,
      });
      return res;
    }
    if (b.action === "recover" || b.action === "order") {
      if (await owned(email)) {
        await code(email);
        return NextResponse.json({ sent: true });
      }
      if (b.action === "recover") return NextResponse.json({ sent: true });
      await Promise.all(editions.map((x) => access(file(x))));
      const { price, source } = offer(b.source);
      const order = await gateway("orders", {
        amount: price * 100,
        currency: "INR",
        notes: { product: "business-kit", source },
      });
      await db.$executeRaw`INSERT INTO "KitOrder"(id,email,source,amount) VALUES (${order.id},${email},${source},${price * 100}::integer)`;
      return NextResponse.json({
        order_id: order.id,
        amount: order.amount,
        key: process.env.RAZORPAY_KEY_ID,
      });
    }
    return result("Unknown action");
  } catch {
    return result(
      "Unable to finish. If you paid, use Already purchased to request your code. Do not pay again.",
      503,
    );
  }
}
