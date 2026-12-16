import { unzipSync } from "fflate";
import { gateway } from "@/lib/cashfree";
import { shopEvent } from "@/lib/shop";
import { NextRequest, NextResponse } from "next/server";
import {
  createHmac,
  randomUUID,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { readFile, access } from "node:fs/promises";
import { join } from "node:path";
import { prisma as db } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import {
  offer,
  editions,
  enabled,
  archiveName,
} from "../../business-kit/offer";
const file = (name: string) =>
  join(process.cwd(), "data", "business-kit", archiveName(name));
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
  const requested = req.nextUrl.searchParams.get("book");
  const name = requested === "Tamil-Mix" ? "Tamil" : requested;
  if (!(await session(req)))
    return NextResponse.json({ access: false }, { status: 401 });
  if (!name)
    return NextResponse.json(
      { access: true },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  if (!editions.some((x) => x === name)) return result("Unknown edition");
  const guide = req.nextUrl.searchParams.get("guide") ?? "1";
  if (!/^(?:[1-9]|10)$/.test(guide)) return result("Unknown guide");
  const prefix = guide.padStart(2, "0") + "-";
  try {
    const entries = unzipSync(await readFile(file(name)), {
      filter: (entry) =>
        entry.name.startsWith(prefix) &&
        /^[a-zA-Z0-9-]+\.pdf$/i.test(entry.name) &&
        entry.originalSize <= 32 * 1024 * 1024,
    });
    const [filename] = Object.keys(entries);
    const pdf = entries[filename];
    if (!pdf || Buffer.from(pdf.subarray(0, 5)).toString() !== "%PDF-")
      throw Error("Missing PDF");
    const mode =
      req.nextUrl.searchParams.get("open") === "1" ? "inline" : "attachment";
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition":
          mode +
          '; filename="TechPulzo-' +
          name +
          "-" +
          filename.replace(/-(Tamil|TechPulzo)-/, "-") +
          '"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    console.error("Kit guide unavailable", name, guide);
    return new Response(
      "This PDF is temporarily unavailable. Please try again or contact TechPulzo. You do not need to pay again.",
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
async function code(email: string) {
  const otp = String(randomInt(100000, 1000000)),
    hash = mac(email + ":" + otp);
  const inserted =
    await db.$executeRaw`INSERT INTO "KitCode"(email,digest) VALUES (${email},${hash}) ON CONFLICT(email) DO UPDATE SET digest=excluded.digest,sent=now(),attempts=0 WHERE "KitCode".sent < now()-interval '60 seconds'`;
  if (!inserted) return;
  const text = `Your TechPulzo download code is ${otp}.

Enter it on the Business Kit page within 5 minutes to unlock your Tamil and English downloads. Never share this code.

Closed the page? Visit https://techpulzo.in/business-kit and select “Already purchased” with your purchase email. You won't be charged again.

If you didn't request this code, you can ignore this email.`;
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f2f6f5;color:#163634;font:16px/1.55 Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">Your private code for the Tamil and English editions expires in 5 minutes.</div>
<div style="padding:24px 12px"><div style="max-width:500px;margin:auto;background:white;border-radius:16px;overflow:hidden">
<div style="background:#0c3533;color:white;padding:22px 24px;font-size:22px;font-weight:bold">Tech<span style="color:#ddfc79">Pulzo</span></div>
<div style="padding:26px 24px">
<div style="font-size:12px;font-weight:bold;letter-spacing:2px;color:#177260">BUSINESS KIT</div>
<h1 style="margin:6px 0 12px;font-size:24px;line-height:1.25">Your download code</h1>
Return to TechPulzo and enter this code to unlock both the Tamil and English editions.
<div style="background:#edf8f2;text-align:center;border-radius:12px;margin:20px 0;padding:18px 0">
<div style="font:bold 34px monospace;letter-spacing:5px">${otp}</div>
<div style="font-size:14px;margin-top:6px">Expires in 5 minutes</div></div>
<strong>Keep this code private.</strong> Our team will never ask you to share it.
<hr style="border:0;border-top:1px solid #dae6e3;margin:22px 0">
<div style="font-size:14px;color:#48625e"><strong>Closed the page?</strong> Open the <a style="color:#106956" href="https://techpulzo.in/business-kit">Business Kit</a>, select “Already purchased” and enter your purchase email. You won’t be charged again.<br><br>If you didn’t request this code, you can ignore this email.</div>
</div></div></div></body></html>`;
  try {
    await sendEmail({
      to: email,
      subject: "Your TechPulzo download code",
      text,
      html,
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
async function settle(id: string, notify: boolean) {
  if (!/^kit_[a-f0-9]{32}$/.test(id)) return result("Unknown order");
  const [local] = await db.$queryRaw<
    { amount: number; refunded: boolean }[]
  >`SELECT amount,refunded FROM "KitOrder" WHERE id=${id}`;
  if (!local || local.refunded)
    return notify ? result("Order unavailable") : result();
  const order = await gateway("orders/" + id);
  if (
    order.order_id !== id ||
    order.order_currency !== "INR" ||
    Math.round(Number(order.order_amount) * 100) !== local.amount ||
    order.order_status !== "PAID"
  )
    return result(
      "Payment not confirmed yet. If debited, check your email and do not pay again.",
      409,
    );
  const payments = await gateway("orders/" + id + "/payments");
  const p = payments.find(
    (x: { payment_status: string; order_id: string }) =>
      x.payment_status === "SUCCESS" && x.order_id === id,
  );
  if (
    !p?.cf_payment_id ||
    p.payment_currency !== "INR" ||
    Math.round(Number(p.payment_amount) * 100) !== local.amount
  )
    return result(
      "Payment not confirmed. Please check your email before retrying.",
      409,
    );
  return grant(
    {
      id: "cf_" + p.cf_payment_id,
      order_id: id,
      amount: local.amount,
      currency: "INR",
      status: "captured",
      amount_refunded: 0,
    },
    notify,
  );
}
export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    if (req.nextUrl.searchParams.has("webhook")) {
      const key = process.env.CASHFREE_SECRET_KEY;
      const timestamp = req.headers.get("x-webhook-timestamp");
      if (
        !key ||
        !timestamp ||
        !enabled() ||
        !same(
          createHmac("sha256", key)
            .update(timestamp + raw)
            .digest("base64"),
          req.headers.get("x-webhook-signature") || "",
        )
      )
        return result("Invalid signature", 403);
      const e = JSON.parse(raw),
        id = e.data?.order?.order_id || e.data?.refund?.order_id;
      if (typeof id === "string" && /^shop_[a-f0-9]{32}$/.test(id))
        return await shopEvent(id, e);
      if (typeof id !== "string" || !id.startsWith("kit_")) return result();
      if (e.type === "PAYMENT_SUCCESS_WEBHOOK") return await settle(id, false);
      if (
        e.data?.refund?.refund_status === "SUCCESS" &&
        /^kit_[a-f0-9]{32}$/.test(id)
      ) {
        const refunds = await gateway("orders/" + id + "/refunds");
        const total = refunds
          .filter(
            (r: { refund_status: string; order_id: string }) =>
              r.refund_status === "SUCCESS" && r.order_id === id,
          )
          .reduce(
            (a: number, r: { refund_amount: number }) =>
              a + Math.round(r.refund_amount * 100),
            0,
          );
        await db.$executeRaw`UPDATE "KitOrder" SET refunded=true WHERE id=${id} AND amount<=${total}::integer`;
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
        return result("Enter a rating and a short comment.");
      await db.$executeRaw`INSERT INTO "KitFeedback" ("orderId",rating,comment) VALUES (${id},${b.rating}::integer,${b.review.trim()})`;
      return result();
    }
    if (!enabled()) return unavailable();
    if (b.action === "confirm") return await settle(String(b.order_id), true);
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
      const phone = String(b.phone || "")
        .replace(/[ -]/g, "")
        .replace(/^\+91/, "");
      if (phone && !/^[6-9]\d{9}$/.test(phone))
        return result("Enter a 10-digit Indian mobile number.");
      const id = "kit_" + randomUUID().replaceAll("-", "");
      const order = await gateway("orders", {
        order_id: id,
        order_amount: price,
        order_currency: "INR",
        customer_details: {
          customer_id: id,
          // Cashfree requires ten digits and permits dummy details. Keep email local.
          customer_phone: phone || "0000000000",
        },
        order_note: "TechPulzo Business Kit",
      });
      if (order.phoneRequired)
        return result(
          "Cashfree needs a valid mobile number for this payment. Enter your 10-digit number to continue.",
        );
      if (!order.payment_session_id || order.order_id !== id)
        return unavailable();
      await db.$executeRaw`INSERT INTO "KitOrder"(id,email,source,amount) VALUES (${id},${email},${source},${price * 100}::integer)`;
      return NextResponse.json({
        order_id: id,
        paymentSessionId: order.payment_session_id,
        mode: process.env.CASHFREE_MODE,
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
