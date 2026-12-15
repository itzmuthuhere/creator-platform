const { Client } = require("pg");
const { readdirSync } = require("node:fs");
const { execFileSync } = require("node:child_process");
async function run() {
  const db = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 15000,
  });
  await db.connect();
  let rows;
  try {
    rows = (
      await db.query(
        'SELECT migration_name,finished_at FROM "_prisma_migrations" WHERE rolled_back_at IS NULL',
      )
    ).rows;
  } finally {
    await db.end();
  }
  const kit = "20261213000000_business_kit";
  const applied = new Set(
    rows.filter((x) => x.finished_at).map((x) => x.migration_name),
  );
  const feedback = "20261213010000_kit_feedback";
  const shop = "20261215000000_shop";
  if (applied.has(shop) && applied.has(feedback) && applied.has(kit)) return;
  const pending = readdirSync("prisma/migrations", {
    withFileTypes: true,
  }).filter((x) => x.isDirectory() && !applied.has(x.name));
  if (
    rows.some((x) => !x.finished_at) ||
    !applied.has("20260817120000_add_editorial_approved") ||
    !pending.length ||
    pending.some((x) => ![kit, feedback, shop].includes(x.name)) ||
    !pending.some((x) => x.name === shop)
  )
    throw Error("Check database history");
  execFileSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    { stdio: "pipe", timeout: 90000 },
  );
  console.log("Business Kit and shop migrations completed");
}
run().catch((e) => {
  console.error(
    "Kit migration stopped. Check database access and migration history.",
    e.code || e.status || "",
  );
  process.exitCode = 1;
});
