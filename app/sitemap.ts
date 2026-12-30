import { db } from "./db";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  const items = await db.product.findMany({
    where: { active: true },
    select: { id: true },
  });
  return [
    "/",
    "/shop",
    "/categories",
    "/deals",
    "/support",
    "/wholesale/register",
    ...items.map((p) => "/product/" + p.id),
  ].map((path) => ({
    url: (process.env.STORE_URL || "http://127.0.0.1:3017") + path,
  }));
}
