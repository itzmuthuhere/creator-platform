export async function gateway(path: string, body?: object) {
  const origin =
    process.env.CASHFREE_MODE === "production"
      ? "https://api.cashfree.com"
      : "https://sandbox.cashfree.com";
  const r = await fetch(origin + "/pg/" + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: {
      "x-client-id": process.env.CASHFREE_APP_ID!,
      "x-client-secret": process.env.CASHFREE_SECRET_KEY!,
      "x-api-version": "2025-01-01",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  if (
    path === "orders" &&
    [400, 422].includes(r.status) &&
    /phone|mobile/i.test(await r.text())
  )
    return { phoneRequired: true };
  if (!r.ok) throw Error("Payment provider unavailable");
  return r.json();
}
