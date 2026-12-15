import Link from "next/link";
import { prisma as db } from "@/lib/prisma";
export const money = (n: number) => "₹" + (n / 100).toLocaleString("en-IN");
export const sold = { paid: { not: null }, refunded: false };
export default async function Sales() {
  const [shop, kit, links, pending] = await Promise.all([
    db.shopOrder.aggregate({
      where: sold,
      _sum: { amount: true },
      _count: true,
    }),
    db.kitOrder.aggregate({
      where: sold,
      _sum: { amount: true },
      _count: true,
    }),
    db.shopProduct.aggregate({ _sum: { clicks: true } }),
    db.shopOrder.count({
      where: { ...sold, address: { not: null }, shipped: false },
    }),
  ]);
  return (
    <Link
      href="/admin/products"
      className="grid grid-cols-2 gap-4 rounded-xl bg-slate-900 p-5 text-white md:grid-cols-4"
    >
      {[
        ["Paid sales", shop._count + kit._count],
        [
          "Gross sales",
          money((shop._sum.amount || 0) + (kit._sum.amount || 0)),
        ],
        ["To ship", pending],
        ["Product affiliate clicks", links._sum.clicks || 0],
      ].map(([label, value]) => (
        <div key={label}>
          <div className="text-sm text-slate-300">{label}</div>
          <strong className="text-2xl">{value}</strong>
        </div>
      ))}
      <small className="col-span-full text-slate-300">
        All time · Includes Business Kit · Excludes fully refunded orders ·
        Manage products →
      </small>
    </Link>
  );
}
