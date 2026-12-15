import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma as db } from "@/lib/prisma";
import AdminLayout from "@/components/admin/AdminLayout";
import Sales, { money, sold } from "@/components/admin/Sales";
import { Editor, Copy, Action } from "./Controls";

export default async function Products({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; page?: string }>;
}) {
  if (!(await getServerSession(authOptions))?.user) redirect("/admin/login");
  const { filter = "", page } = await searchParams;
  const n = Math.max(1, Math.min(100000, parseInt(page || "1") || 1));
  const pagination = {
    skip: (n - 1) * 25,
    take: 26,
    orderBy: { paid: "desc" as const },
  };
  const where =
    filter === "ship"
      ? { ...sold, address: { not: null }, shipped: false }
      : { paid: { not: null }, ...(filter ? { productId: filter } : {}) };
  const [products, counts, kit, orders, legacy] = await Promise.all([
    db.shopProduct.findMany({
      orderBy: { updatedAt: "desc" },
      include: { file: { select: { name: true } } },
    }),
    db.shopOrder.groupBy({
      by: ["productId"],
      where: sold,
      _count: true,
      _sum: { amount: true },
    }),
    db.kitOrder.aggregate({
      where: sold,
      _count: true,
      _sum: { amount: true },
    }),
    filter === "kit" ? [] : db.shopOrder.findMany({ where, ...pagination }),
    filter === "kit"
      ? db.kitOrder.findMany({ where: { paid: { not: null } }, ...pagination })
      : [],
  ]);
  const list = [...orders, ...legacy];
  const link = (f: string, i = 1) =>
    "/admin/products?filter=" +
    encodeURIComponent(f) +
    "&page=" +
    i +
    "#orders";
  return (
    <AdminLayout>
      <div className="space-y-6 text-slate-900 dark:text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Products & sales</h1>
          <Editor />
        </div>
        <Sales />
        <section className="divide-y divide-gray-200 rounded-xl bg-white text-sm dark:bg-gray-900">
          {products.map((p) => {
            const c = counts.find((x) => x.productId === p.id),
              path = "/buy/" + p.id;
            return (
              <div key={p.id} className="flex flex-wrap items-center gap-4 p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.image}
                  alt=""
                  className="size-16 rounded-lg object-cover"
                />
                <div className="min-w-40 flex-1">
                  <strong>{p.title}</strong>
                  <p className="text-gray-500">
                    {p.affiliate
                      ? "Affiliate"
                      : (p.physical ? "Physical" : "Digital") +
                        " · " +
                        money(p.amount)}{" "}
                    · {p.active ? "Live" : "Hidden"}
                  </p>
                </div>
                {p.affiliate ? (
                  <span>{p.clicks} retailer clicks</span>
                ) : (
                  <Link href={link(p.id)}>
                    {c?._count || 0} sold · {money(c?._sum.amount || 0)}
                  </Link>
                )}
                <div className="flex gap-4 font-medium text-violet-600">
                  {p.active && (
                    <>
                      <a href={path} target="_blank" rel="noreferrer">
                        View
                      </a>
                      <Copy path={path} />
                    </>
                  )}
                  <Editor p={p} />
                </div>
              </div>
            );
          })}
          <div className="flex flex-wrap gap-4 p-5">
            <strong className="flex-1">Business Kit · Existing download</strong>
            <Link href={link("kit")}>
              {kit._count} sold · {money(kit._sum.amount || 0)}
            </Link>
            <Copy path="/business-kit" />
          </div>
        </section>
        <section id="orders" className="space-y-3">
          <h2 className="text-xl font-bold">
            Orders ·{" "}
            {filter === "kit"
              ? "Business Kit"
              : filter === "ship"
                ? "Awaiting shipment"
                : products.find((p) => p.id === filter)?.title || "Shop"}
          </h2>
          <div className="flex gap-4 text-sm text-violet-600">
            <Link href={link("")}>Shop orders</Link>
            <Link href={link("ship")}>To ship</Link>
            <Link href={link("kit")}>Business Kit</Link>
          </div>
          {!list.length && <p>No matching paid orders.</p>}
          {list.slice(0, 25).map((o) => (
            <article
              key={o.id}
              className="grid gap-3 rounded-xl bg-white p-4 text-sm break-words md:grid-cols-3 dark:bg-gray-900"
            >
              <div>
                <strong>
                  {"title" in o ? o.title : "Business Kit"} · {money(o.amount)}
                </strong>
                <p>
                  {o.paid?.toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })}{" "}
                  IST
                </p>
                <small className="break-all">
                  {o.id} · Payment {o.payment}
                </small>
              </div>
              <div>
                {o.email}
                {"phone" in o && (
                  <>
                    <p>{o.phone}</p>
                    <p>{o.address}</p>
                  </>
                )}
              </div>
              <div>
                {o.refunded ? (
                  "Refunded"
                ) : "address" in o ? (
                  <>
                    {o.address ? (
                      o.shipped ? (
                        "Shipped"
                      ) : (
                        <Action id={o.id} action="ship" />
                      )
                    ) : (
                      "Digital"
                    )}
                    <p>
                      {o.sent ? (
                        "Receipt sent"
                      ) : (
                        <Action id={o.id} action="retry" />
                      )}
                    </p>
                  </>
                ) : (
                  "Paid · " + o.source
                )}
              </div>
            </article>
          ))}
          <div className="flex gap-4">
            {n > 1 && <Link href={link(filter, n - 1)}>Previous</Link>}
            {list.length > 25 && <Link href={link(filter, n + 1)}>Next</Link>}
          </div>
        </section>
      </div>
    </AdminLayout>
  );
}
