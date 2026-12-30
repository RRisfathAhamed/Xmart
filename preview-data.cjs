const fs = require("fs"),
  path = "xmart-preview/dist/";
const products = [],
  banks = ["Colombo Demo Bank", "Island Sample Bank"].map((bankName, i) => ({
    bankName,
    accountNumber: "DEMO-0000-000" + (i + 1),
    accountName: "XMART TEST ONLY",
    branch: "Colombo",
    logo: "",
  }));
const categories = [
  "Mobile Phones",
  "Phone Cases",
  "Tempered Glasses",
  "Phone Displays",
  "Chargers & Cables",
  "Power Banks",
  "Headphones",
  "Wearables",
  "Phone Stands",
  "Batteries",
];
function add(name, brand, c, price, image, details) {
  if (!fs.existsSync(path + image + ".webp")) throw Error(image);
  const id = "DEMO" + String(products.length + 1).padStart(4, "0");
  products.push({
    id,
    name,
    brand,
    category: categories[c],
    price,
    image: "/" + image + ".webp",
    details,
    barcode: id,
    featured: products.length < 8,
    deal: products.length % 6 === 3,
  });
}
const phones = [
  "16 Pro Max",
  "16 Pro",
  "15",
  "15 Plus",
  "15 Pro",
  "15 Pro Max",
  "14",
  "14 Plus",
  "14 Pro",
  "14 Pro Max",
  "13",
  "13 Pro",
  "13 Pro Max",
  "12",
  "12 Pro",
  "12 Pro Max",
]
  .map((x) => "iPhone " + x)
  .concat(
    [
      "S24",
      "S24 Ultra",
      "S23",
      "S23 Ultra",
      "S22",
      "A32",
      "A12",
      "A54",
      "A55",
      "M02",
      "A15",
      "A35",
      "S21",
      "S20",
    ].map((x) => "Galaxy " + x),
  );
for (let i = 0; i < 3; i++) {
  phones
    .slice(0, 4)
    .forEach((n, j) =>
      add(
        n + " " + [256, 512, 128][i] + "GB",
        "Apple",
        0,
        [350999, 319900, 229900, 264900][j] + [0, 40000, -20000][i],
        ["iphone", "phone0", "phone2", "phone3"][j],
        ["Desert Titanium", "White Titanium", "Black", "Blue"][j],
      ),
    );
  add(
    "USB-C Fast Charge " + (i + 1) + " m",
    "UGREEN",
    4,
    1990 + i * 500,
    "USB-C-connector-and-cable",
    "Braided charging cable",
  );
  add(
    ["AirPods Pro", "Tune 770NC", "Studio Wireless"][i],
    ["Apple", "JBL", "Remax"][i],
    6,
    [63990, 29900, 8900][i],
    i ? "c6" : "AirPod_pro",
    "Wireless audio",
  );
  add(
    "Power Bank " + [10000, 20000, 30000][i] + " mAh",
    "Baseus",
    5,
    7990 + i * 4000,
    "c5",
    "USB-C charging",
  );
  add(
    "Galaxy Watch " + [5, 6, 7][i],
    "Samsung",
    7,
    36900 + i * 10000,
    "c7",
    "Bluetooth • Black",
  );
  add(
    ["Desk", "Folding", "Travel"][i] + " phone stand",
    "UGREEN",
    8,
    1990 + i * 500,
    "c8",
    "Adjustable angle",
  );
  add(
    [20, 30, 45][i] + "W USB-C Adapter",
    "Anker",
    4,
    5990 + i * 1000,
    i ? "c4" : "adapter",
    "Wall charger",
  );
}
phones.forEach((n, i) => {
  const b = i < 16 ? "Apple" : "Samsung";
  for (const [kind, c, price, image, brand] of [
    ["Silicone case", 1, 2490, "case", "Remax"],
    ["Rugged case", 1, 3490, "c1", "Baseus"],
    ["Clear glass", 2, 1020, "glass", "Remax"],
    ["Privacy glass", 2, 1690, "c2", "Baseus"],
    ["Replacement display", 3, 6250, "display", "Crown LCD"],
    ["Battery", 9, 10490, "battery", b],
  ])
    add(n + " " + kind, brand, c, price, image, "For " + b + " " + n);
});
if (new Set(products.map((p) => p.name)).size !== 210)
  throw Error("Invalid catalog");
fs.writeFileSync(
  path + "catalog.js",
  "const " +
    Object.entries({ products, categories, banks })
      .map(([k, v]) => k + "=" + JSON.stringify(v))
      .join(",") +
    ";",
);
async function seed() {
  const url = new URL(process.env.DATABASE_URL);
  if (url.hostname !== "127.0.0.1" || url.search !== "?schema=xmart_preview")
    throw Error("Preview only");
  const db = new (require("@prisma/client").PrismaClient)();
  try {
    await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        "CREATE SEQUENCE IF NOT EXISTS codes START 10001",
      );
      await tx.product.createMany({
        data: products.map((p) => ({
          ...p,
          image: "/preview-assets/" + p.image.slice(1),
          trade: p.price,
          cost: 0,
        })),
        skipDuplicates: true,
      });
      await tx.stock.createMany({
        data: products.map((p) => ({
          product: p.id,
          qty: 25,
          warehouse: "Preview",
        })),
        skipDuplicates: true,
      });
      await tx.recordEntry.createMany({
        data: banks.map((data, i) => ({
          id: "preview-bank-" + i,
          actor: 0,
          kind: "bank",
          data,
        })),
        skipDuplicates: true,
      });
      console.log(
        await tx.product.count(),
        await tx.recordEntry.count({ where: { kind: "bank" } }),
      );
    });
  } finally {
    await db.$disconnect();
  }
}
if (process.argv.includes("--seed")) seed();
