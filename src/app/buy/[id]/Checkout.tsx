"use client";
import { useState } from "react";
import { loadPay } from "@/lib/loadPay";

export default function Checkout({
  id,
  physical,
  amount,
  version,
}: {
  id: string;
  physical: boolean;
  amount: number;
  version: string;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [done, setDone] = useState(""),
    [pending, setPending] = useState("");
  async function submit(f: FormData) {
    setBusy(true);
    setMessage("");
    async function post(body: FormData) {
      const r = await fetch("/api/shop", { method: "POST", body });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      return data;
    }
    try {
      let order = pending;
      if (!order) {
        const pay = await loadPay();
        const data = await post(f);
        order = data.id;
        setPending(order);
        await pay({ mode: data.mode }).checkout({
          paymentSessionId: data.session,
          redirectTarget: "_modal",
        });
      }
      const confirm = new FormData();
      confirm.set("action", "confirm");
      confirm.set("order", order);
      await post(confirm);
      setDone(order);
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Check your email before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (done)
    return (
      <div role="status" className="rounded-xl bg-teal-50 p-5 break-all">
        <strong>Payment received</strong>
        <p>
          {physical
            ? "Your order is confirmed."
            : "Check your email for your private download link."}
        </p>
        <small>{done}</small>
      </div>
    );
  return (
    <form
      className="space-y-4 border-t border-gray-200 pt-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      <input type="hidden" name="product" value={id} />
      <input type="hidden" name="version" value={version} />
      <p className="text-sm">
        {physical
          ? "Shipping is included. Enter your delivery details."
          : "We’ll email your download link after payment."}
      </p>
      <fieldset disabled={busy || !!pending} className="grid grid-cols-2 gap-3">
        {[
          ["email", "Email", "email"],
          ["phone", "Mobile number", "tel-national"],
          ...(physical
            ? [
                ["name", "Full name", "name"],
                ["street", "House, street and area", "street-address"],
                ["city", "City", "address-level2"],
                ["state", "State / UT", "address-level1"],
                ["pin", "PIN code", "postal-code"],
              ]
            : []),
        ].map(([name, label, auto]) => (
          <label
            key={name}
            className={
              "text-sm font-medium " +
              (["city", "state"].includes(name) ? "" : "col-span-2")
            }
          >
            {label}
            <input
              required
              name={name}
              autoComplete={auto}
              type={
                name === "email" ? "email" : name === "phone" ? "tel" : "text"
              }
              inputMode={name === "pin" ? "numeric" : undefined}
              pattern={
                name === "pin"
                  ? "[1-9][0-9]{5}"
                  : name === "phone"
                    ? "[6-9][0-9]{9}"
                    : undefined
              }
              maxLength={200}
              className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-base"
            />
          </label>
        ))}
      </fieldset>
      {message && (
        <p role="alert" className="text-sm text-red-700">
          {message}
        </p>
      )}
      <button
        disabled={busy}
        className="w-full rounded-xl bg-teal-900 p-4 font-bold text-white disabled:opacity-60"
      >
        {busy
          ? "Please wait…"
          : pending
            ? "Check payment status"
            : "Pay ₹" +
              (amount / 100).toLocaleString("en-IN") +
              " with Cashfree"}
      </button>
      {pending && !busy && (
        <button type="button" onClick={() => setPending("")}>
          Cancelled without paying? Start again
        </button>
      )}
    </form>
  );
}
