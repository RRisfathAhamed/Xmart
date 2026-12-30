const { PrismaClient } = require("@prisma/client"),
  db = new PrismaClient(),
  crypto = require("crypto");
const products = [
  ["iphone", "iPhone 16 Pro Max", 0, 0, 350999, "256GB | Desert Titanium"],
  [
    "glass",
    "A32 Tempered Glass",
    1,
    2,
    1020,
    "Clear tempered glass for Samsung A32",
  ],
  [
    "display",
    "M02 LCD Display Ronyee",
    6,
    3,
    6250,
    "Samsung Galaxy M02 replacement display",
  ],
  ["battery", "S24 Battery", 1, 9, 10490, "Galaxy S24 | Replacement battery"],
  ["phone0", "iPhone 16 Pro", 0, 0, 319900, "128GB | White Titanium"],
  ["c6", "JBL Tune 770NC", 5, 6, 29900, "Wireless noise cancelling headphones"],
  ["c5", "Baseus Power Bank", 2, 5, 11990, "20,000 mAh | USB-C"],
  ["c7", "Galaxy Watch", 1, 7, 46900, "Black | Bluetooth"],
  ["phone2", "iPhone 15", 0, 0, 229900, "128GB | Black"],
  ["c1", "Galaxy Rugged Case", 4, 1, 2490, "Shock resistant | Black"],
  ["c4", "Anker Fast Charger", 3, 4, 7990, "USB-C | Cable included"],
  ["c8", "UGREEN Phone Stand", 7, 8, 2990, "Adjustable desk stand"],
  ["case", "iPhone Silicone Case", 0, 1, 4990, "For iPhone 16 Pro Max"],
  ["adapter", "20W USB-C Adapter", 0, 4, 6990, "Fast charging for iPhone"],
  ["cable", "USB-C Cable", 0, 4, 3490, "iPhone charging cable | 1 m"],
  ["phone3", "iPhone 15 Plus", 0, 0, 264900, "256GB | Blue"],
  ["c0", "iPhone 15 Pink", 0, 0, 234900, "128GB | Pink"],
  ["c3", "A12 Display", 6, 3, 6500, "Replacement LCD screen"],
];
async function seed() {
  await db.$executeRawUnsafe("CREATE SEQUENCE IF NOT EXISTS codes START 10001");
  const salt = crypto.randomBytes(16).toString("hex");
  await db.customer.upsert({
    where: { email: "admin@xmart.local" },
    update: {},
    create: {
      email: "admin@xmart.local",
      name: "Store Manager",
      role: "Admin",
      phone: "admin",
      code: "ADMIN",
      hash:
        salt +
        ":" +
        crypto.scryptSync(process.env.ADMIN_PASSWORD, salt, 64).toString("hex"),
    },
  });
  for (const [i, [id, name, b, c, price, details]] of products.entries()) {
    const data = {
      id,
      name,
      brand: [
        "Apple",
        "Samsung",
        "Baseus",
        "Anker",
        "Remax",
        "JBL",
        "Crown LCD",
        "UGREEN",
      ][b],
      category: [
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
      ][c],
      price,
      details,
      image: "/" + id + ".webp",
      trade: Math.floor(price * 0.85),
      cost: Math.floor(price * 0.65),
      featured: i < 4,
      deal: i === 1 || (i >= 8 && i <= 11),
      barcode: String(4791000000000 + i),
      group: c === 3 ? "LCD1" : "",
      created: new Date(Date.now() - Math.abs(i - 5) * 86400000),
    };
    await db.product.upsert({
      where: { id },
      update: {},
      create: {
        ...data,
        inventory: { create: { warehouse: "Colombo", qty: i === 2 ? 0 : 25 } },
      },
    });
  }
}
seed().finally(() => db.$disconnect());
