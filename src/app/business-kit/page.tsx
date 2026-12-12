import { access } from "node:fs/promises";
import { join } from "node:path";
import { prisma } from "@/lib/prisma";
import { offer, enabled, editions } from "./offer";
import Kit from "./Kit";
export const metadata = {
  title: "100 Business Ideas for India | Nithie NR",
  description:
    "Explore 100 illustrated business ideas, compare costs and plan your first sale. Tamil and English included.",
  alternates: { canonical: "https://techpulzo.in/business-kit" },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ src?: string }>;
}) {
  const deal = offer((await searchParams).src);
  let ready = false;
  let reviews: { rating: number; review: string }[] = [];
  if (enabled()) {
    try {
      reviews = await prisma.$queryRaw<
        typeof reviews
      >`SELECT rating,review FROM "KitOrder" WHERE approved AND paid IS NOT NULL AND NOT refunded AND review IS NOT NULL AND rating IS NOT NULL ORDER BY paid DESC LIMIT 6`;
      await Promise.all(
        editions.map((name) =>
          access(join(process.cwd(), "data", "business-kit", name + ".zip")),
        ),
      );
      ready = true;
    } catch {
      console.error(
        "Business kit unavailable. Check private files, database and migrations.",
      );
    }
  }
  return <Kit {...deal} ready={ready} reviews={reviews} />;
}
