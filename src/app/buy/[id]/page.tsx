import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Checkout from "./Checkout";
export const dynamic = "force-dynamic";
export default async function Product({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const p = await prisma.shopProduct.findFirst({ where: { id, active: true } });
  if (!p) notFound();
  return (
    <main className="min-h-screen bg-[#eff4ef] px-4 py-6 text-[#123d35] sm:py-14">
      <div className="mx-auto max-w-5xl">
        <header className="mb-5 text-2xl font-black tracking-tight">
          Tech<span className="text-teal-700">Pulzo</span>
        </header>
        <article className="grid overflow-hidden rounded-3xl bg-white shadow-xl shadow-teal-950/5 md:grid-cols-2">
          <div className="bg-[#e1eae5]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="aspect-square w-full object-contain md:sticky md:top-4"
              src={p.image}
              alt={p.title}
            />
          </div>
          <section className="min-w-0 space-y-5 p-6 sm:p-10">
            <span className="text-xs font-bold uppercase tracking-widest text-teal-700">
              {p.affiliate
                ? "Partner offer"
                : p.physical
                  ? "Delivery across India"
                  : "Digital download"}
            </span>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">
              {p.title}
            </h1>
            {!p.affiliate && (
              <p className="text-2xl font-bold">
                ₹{(p.amount / 100).toLocaleString("en-IN")}
              </p>
            )}
            <p className="whitespace-pre-wrap break-words leading-7 text-slate-600">
              {p.description}
            </p>
            {p.affiliate ? (
              <form action="/api/shop" method="post" className="space-y-4">
                <input type="hidden" name="action" value="visit" />
                <input type="hidden" name="product" value={id} />
                <p className="text-sm">
                  We may earn a commission if you buy through this link. The
                  retailer handles pricing, checkout and delivery.
                </p>
                <button className="w-full rounded-xl bg-teal-900 p-4 font-bold text-white">
                  See price on {new URL(p.affiliate).hostname} ↗
                </button>
              </form>
            ) : (
              <Checkout
                id={id}
                physical={p.physical}
                amount={p.amount}
                version={p.updatedAt.toISOString()}
              />
            )}
          </section>
        </article>
      </div>
    </main>
  );
}
