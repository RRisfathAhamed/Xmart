import { db } from "./db";
import type { Prisma } from "@prisma/client";

export const standardBrands = [
  "Apple",
  "Samsung",
  "Baseus",
  "Anker",
  "Remax",
  "JBL",
  "Crown LCD",
  "UGREEN",
];
export type Courier = {
  name: string;
  charge: number;
  tracking: string;
  logo: string;
  active: boolean;
};
export type BrandRecord = { name: string; logo: string };
export async function brandList() {
  const entries = await db.recordEntry.findMany({
    where: { kind: "brand" },
    select: { data: true },
    orderBy: { created: "asc" },
  });
  const list = new Map(
    standardBrands.map((name, i) => [
      name.toLowerCase(),
      { name, logo: "/b" + i + ".webp" },
    ]),
  );
  for (const row of entries) {
    const item = row.data as BrandRecord;
    list.set(item.name.toLowerCase(), item);
  }
  return [...list.values()];
}
export async function courierList(
  config: { couriers: string; delivery: number },
  tx: Prisma.TransactionClient = db,
) {
  const list = new Map<string, Courier>();
  for (const name of config.couriers
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)) {
    const id = ["domex", "prompt", "koombiyo", "fardar"].find((x) =>
      name.toLowerCase().includes(x),
    );
    list.set(name.toLowerCase(), {
      name,
      charge: config.delivery,
      active: true,
      tracking: "",
      logo: id ? "/" + id + ".webp" : "",
    });
  }
  const entries = await tx.recordEntry.findMany({
    where: { kind: "courier" },
    select: { data: true },
    orderBy: { created: "asc" },
  });
  for (const row of entries) {
    const item = row.data as Courier;
    list.set(item.name.toLowerCase(), item);
  }
  return [...list.values()];
}
