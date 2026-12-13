import { access } from "node:fs/promises";
import { join } from "node:path";
import { prisma } from "@/lib/prisma";
import { offer, enabled, editions, archiveName } from "./offer";
import Kit from "./Kit";
export const metadata = {
  title: "100 Business Ideas for India | Nithie NR",
  description:
    "Preview 100 illustrated ideas with step-by-step launch plans, supplier questions and editable cost worksheets. Get 10 guides each in Tamil and English.",
  alternates: { canonical: "https://techpulzo.in/business-kit" },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ src?: string }>;
}) {
  const deal = offer((await searchParams).src);
  let ready = false;
  if (enabled()) {
    try {
      await prisma.$queryRaw`SELECT id FROM "KitOrder" LIMIT 0`;
      await Promise.all(
        editions.map((name) =>
          access(
            join(process.cwd(), "data", "business-kit", archiveName(name)),
          ),
        ),
      );
      ready = true;
    } catch {
      console.error(
        "Business kit unavailable. Check private files, database and migrations.",
      );
    }
  }
  return <Kit {...deal} ready={ready} />;
}
