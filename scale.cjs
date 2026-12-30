const { PrismaClient } = require("@prisma/client"),
  assert = require("node:assert/strict"),
  { chromium } = require("playwright");
if (!process.env.DATABASE_URL.endsWith("?schema=catalog_qa"))
  throw Error("Dedicated QA only");
const db = new PrismaClient(),
  base = "http://127.0.0.1:3018";
(async () => {
  await db.$executeRaw`INSERT INTO "Product" (id,name,brand,category,image,details,price,trade,cost,barcode,"group") SELECT 'scale-'||n,'QA Model '||n,'Testbrand '||(n%110),'Category '||(n%105)||' / Subcategory '||(n%540),'/iphone.webp','256GB Black',n+1000,500,250,'QA-'||n,CASE WHEN n<3 THEN 'QA shared' ELSE '' END FROM generate_series(1,10050)n ON CONFLICT DO NOTHING`;
  await db.$executeRaw`INSERT INTO "Stock" (product,warehouse,qty) SELECT 'scale-'||n,'QA',1 FROM generate_series(2,10050)n ON CONFLICT DO NOTHING`;
  const get = async (q) => {
    const res = await fetch(base + "/catalog?" + q);
    assert.equal(res.status, 200);
    return res.json();
  };
  const first = await get("sort=Lowest%20price");
  assert.equal(first.total, 10050);
  assert.equal(first.items.length, 20);
  assert.equal(first.items[0].stock, 1);
  assert.equal(first.items[1].stock, 1);
  for (const p of first.items)
    for (const k of ["trade", "cost", "minimum", "inventory"])
      assert.ok(!(k in p));
  assert.equal(
    (await get("offset=20&sort=Lowest%20price")).items[0].id,
    "scale-21",
  );
  assert.equal((await get("q=QA-10050")).total, 1);
  assert.ok(
    (await get("category=Category%205&shade=Black&capacity=256GB")).total > 0,
  );
  const times = [];
  for (let i = 0; i < 5; i++)
    await Promise.all(
      Array.from({ length: 6 }, async (_, j) => {
        const start = performance.now();
        let d = await get(
          "q=model&brand=Testbrand%20" + j + "&offset=" + i * 20,
        );
        assert.ok(d.total > 80);
        times.push(Math.round(performance.now() - start));
      }),
    );
  console.log(
    "Catalog QA: 10,050 items, 110 brands, 105 top categories, nested paths, pricing projection, group stock and pages passed. 30 requests, concurrency 6, p95 ms",
    times.sort((a, b) => a - b)[28],
  );
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 790 } });
    p.setDefaultTimeout(9000);
    await p.goto(base + "/shop");
    await p.locator("article").first().waitFor();
    assert.equal(await p.locator("article").count(), 20);
    for (const n of [50, 100, 20]) {
      await p.getByLabel("Products per page").selectOption(String(n));
      await p.waitForFunction(
        (n) => document.querySelectorAll("article").length === n,
        n,
      );
    }
    await p.getByText("Next", { exact: true }).click();
    await p.waitForTimeout(900);
    await p.locator("article .add").first().click();
    await p.locator("header [aria-label=Cart]").click();
    await p.locator(".cartline").waitFor();
    await p.goto(base + "/search?q=QA-10050");
    await p.getByText("QA Model 10050", { exact: true }).first().waitFor();
    console.log(
      "Large catalog mobile listing, search and cart hydration passed",
    );
  } finally {
    await b.close();
  }
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
