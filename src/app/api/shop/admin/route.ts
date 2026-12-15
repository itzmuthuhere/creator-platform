import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/prisma";
import { receipt } from "@/lib/shop";

const fail = (error: string) => Response.json({ error }, { status: 400 });
export async function POST(req: Request) {
  if (
    !(await getServerSession(authOptions))?.user ||
    req.headers.get("origin") !==
      new URL(process.env.NEXTAUTH_URL || req.url).origin
  )
    return new Response(null, { status: 403 });
  try {
    const f = await req.formData(),
      get = (k: string) => String(f.get(k) || "").trim(),
      id = get("id"),
      action = get("action");
    if (action === "ship") {
      await db.shopOrder.updateMany({
        where: {
          id,
          address: { not: null },
          paid: { not: null },
          refunded: false,
        },
        data: { shipped: true },
      });
    } else if (action === "retry") {
      await receipt(id);
    } else if (action === "save") {
      const old = id
        ? await db.shopProduct.findUniqueOrThrow({ where: { id } })
        : null;
      const title = get("title"),
        description = get("description"),
        image = get("image"),
        kind = get("kind"),
        physical = kind === "physical",
        affiliate = kind === "affiliate" ? get("affiliate") : null;
      if (
        !title ||
        title.length > 120 ||
        !description ||
        description.length > 6000 ||
        !image.startsWith("https://res.cloudinary.com/")
      )
        return fail("Add a title, description and photo.");
      if (
        !["physical", "digital", "affiliate"].includes(kind) ||
        (old &&
          (old.physical !== physical ||
            !!old.affiliate !== (kind === "affiliate")))
      )
        return fail("Invalid type");
      if (affiliate !== null && new URL(affiliate).protocol !== "https:")
        return fail("Use an HTTPS affiliate link.");
      const amount = affiliate ? 0 : Math.round(Number(get("price")) * 100);
      if (
        !affiliate &&
        (!/^\d+(\.\d{1,2})?$/.test(get("price")) ||
          amount < 100 ||
          amount > 10000000)
      )
        return fail("Enter a price between INR 1 and 100,000.");
      const file = f.get("asset");
      let fileId = old?.fileId || null;
      if (kind === "digital" && file instanceof File && file.size) {
        if (file.size > 10 * 1024 * 1024 || !/\.(pdf|zip)$/i.test(file.name))
          return fail("Use a PDF or ZIP up to 10 MB.");
        const asset = await db.shopFile.create({
          data: {
            name: file.name.replace(/[^a-z0-9._-]/gi, "_"),
            body: new Uint8Array(await file.arrayBuffer()),
          },
          select: { id: true },
        });
        fileId = asset.id;
      }
      if (kind === "digital" && !fileId) return fail("Upload a digital file.");
      const data = {
        title,
        description,
        image,
        physical,
        affiliate,
        amount,
        fileId,
        active: get("active") === "on",
      };
      if (old) await db.shopProduct.update({ where: { id }, data });
      else await db.shopProduct.create({ data });
    } else return fail("Invalid action");
    return Response.json({ ok: true });
  } catch {
    return fail("Unable to save. Check the link, file size and connection.");
  }
}
