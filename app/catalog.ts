import { db, trade, clean, settings } from "./db";
import { Prisma } from "@prisma/client";
const sql = Prisma.sql;
const price = (role?: string) =>
  role === "Dealer"
    ? sql`COALESCE((SELECT (m.data->>'dealer')::numeric FROM "RecordEntry" m WHERE m.id='merch-'||p.id),p.trade)`
    : trade(role)
      ? sql`p.trade`
      : sql`p.price`;
const shade = sql`substring(p.details||' '||p.name from '(?i)Desert Titanium|White Titanium|Black|White|Pink|Blue|Gold|Silver|Green|Purple|Grey')`;
const sizeFacet = sql`substring(p.details||' '||p.name from '(?i)[0-9]+[.]?[0-9]* *(?:mm|cm|inch|mAh|W)\\y')`;
const storage = sql`substring(p.details||' '||p.name from '(?i)[0-9]+ *(?:GB|TB)')`;
export async function facets(role?: string) {
  const [f] = await db.$queryRaw<any[]>(
    sql`SELECT array_agg(distinct brand) brands,array_agg(distinct category) categories,array_agg(distinct ${shade}) shades,array_agg(distinct ${storage}) capacities, array_agg(distinct ${sizeFacet}) sizes, max(${price(role)}) maximum FROM "Product" p WHERE active`,
  );
  return {
    brands: f.brands || [],
    categories: f.categories || [],
    shades: (f.shades || []).filter(Boolean),
    sizes: (f.sizes || []).filter(Boolean),
    capacities: (f.capacities || []).filter(Boolean),
    maximum: Math.max(1000, Number(f.maximum)),
  };
}
export async function browse(
  params: URLSearchParams,
  role?: string,
  fuzzy = false,
): Promise<any> {
  const get = (k: string) => (params.get(k) || "").slice(0, 150);
  const conditions = [sql`p.active`];
  const ids = params.getAll("id").slice(0, 500);
  if (ids.length) conditions.push(sql`p.id IN (${Prisma.join(ids)})`);
  const tokens = get("q")
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8);
  const groups = tokens.length
    ? (await settings()).synonyms
        .toLowerCase()
        .split(";")
        .map((group) =>
          group
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        )
    : [];
  for (const token of tokens) {
    const words = groups.find((g) => g.includes(token)) || [token];
    if (fuzzy && /^[a-z0-9]{4,16}$/.test(token) && words.length === 1) {
      const pattern =
        "(" +
        Array.from(
          token,
          (_, i) => token.slice(0, i) + "." + token.slice(i + 1),
        ).join("|") +
        ")";
      conditions.push(
        sql`lower(concat_ws(' ',p.name,p.brand,p.id)) ~ ${pattern}`,
      );
      continue;
    }
    conditions.push(
      sql`(${Prisma.join(
        words.map(
          (w) =>
            sql`strpos(lower(concat_ws(' ',p.id,p.name,p.brand,p.category,p.barcode,p.details)),${w})>0`,
        ),
        " OR ",
      )})`,
    );
  }
  const category = params.getAll("category").slice(0, 100);
  if (category.length)
    conditions.push(
      sql`(${Prisma.join(
        category.map(
          (c) => sql`(p.category=${c} OR starts_with(p.category,${c + " / "}))`,
        ),
        " OR ",
      )})`,
    );
  for (const [k, field] of [
    ["brand", sql`p.brand`],
    ["shade", shade],
    ["capacity", storage],
    ["size", sizeFacet],
  ] as const) {
    const values = params.getAll(k).slice(0, 100);
    if (values.length)
      conditions.push(sql`${field} IN (${Prisma.join(values)})`);
  }
  if (get("min"))
    conditions.push(sql`${price(role)}>=${Number(get("min")) || 0}`);
  if (get("max"))
    conditions.push(sql`${price(role)}<=${Number(get("max")) || 0}`);
  if (get("deals")) conditions.push(sql`p.deal`);
  if (get("view") === "featured") conditions.push(sql`p.featured`);
  if (get("view") === "accessories")
    conditions.push(sql`p.category<>'Mobile Phones'`);
  if (get("type") === "chargers")
    conditions.push(sql`p.name ~* 'charger|adapter'`);
  if (get("type") === "cables")
    conditions.push(sql`(p.name||' '||p.details) ~* 'cable'`);
  if (get("rating"))
    conditions.push(
      sql`(SELECT avg(stars) FROM "Review" rv WHERE product=p.id AND NOT EXISTS(SELECT 1 FROM "RecordEntry" m WHERE m.id='review:'||rv.buyer||':'||rv.product AND m.data->>'status'<>'Approved'))>=${Number(get("rating")) || 0}`,
    );
  const sort =
    get("sort") ||
    (get("view") === "new"
      ? "Newest"
      : ["best", "trending"].includes(get("view"))
        ? "Best sellers"
        : "");
  const order =
    sort === "Lowest price"
      ? sql`price ASC`
      : sort === "Highest price"
        ? sql`price DESC`
        : sort === "Newest"
          ? sql`created DESC`
          : sort === "Best sellers"
            ? sql`rank DESC`
            : sql`featured DESC,barcode ASC`;
  const available =
    get("stock") === "yes"
      ? sql`stock>0`
      : get("stock") === "no"
        ? sql`stock=0`
        : sql`true`;
  const offset = Math.max(
    0,
    Math.min(1e7, Math.floor(Number(get("offset")) || 0)),
  );
  const rows = await db.$queryRaw<any[]>(sql`
 WITH inventory AS (SELECT CASE WHEN x."group"='' THEN 'i'||x.id ELSE 'g'||x."group" END k, sum(s.qty)::int qty FROM "Stock" s JOIN "Product" x ON x.id=s.product WHERE x.active AND s.warehouse<>'Damaged' GROUP BY 1),
 sold AS (SELECT l->>'id' id,sum((l->>'qty')::int)::int rank FROM "Sale" CROSS JOIN LATERAL jsonb_array_elements(lines) l WHERE paid AND status='Delivered' AND (${get("view") !== "trending"} OR "created">=NOW()-INTERVAL '30 days') AND ${get("view") === "trending" || sort === "Best sellers" || get("view") === "best"} GROUP BY 1),
 items AS (SELECT p.id,p.barcode,p.featured,p.created,${price(role)} price,coalesce(i.qty,0) stock,coalesce(sold.rank,0) rank FROM "Product" p LEFT JOIN inventory i ON i.k=CASE WHEN p."group"='' THEN 'i'||p.id ELSE 'g'||p."group" END LEFT JOIN sold ON sold.id=p.id WHERE ${Prisma.join(conditions, " AND ")})
 SELECT id,stock,rank,price,count(*) over()::int total FROM items WHERE ${available} AND (${!["best", "trending"].includes(get("view"))} OR rank>0) ORDER BY ${order},id LIMIT ${ids.length || ([20, 50, 100].includes(Number(get("limit"))) ? Number(get("limit")) : 20)} OFFSET ${offset}`);
  if (
    !rows.length &&
    !offset &&
    !fuzzy &&
    tokens.some((t) => /^[a-z0-9]{4,16}$/.test(t))
  )
    return browse(params, role, true);
  const keys = rows.map((r) => r.id);
  const [products, media, eligible] = await Promise.all([
    db.product.findMany({
      where: { id: { in: keys }, active: true },
      select: {
        id: true,
        name: true,
        brand: true,
        group: true,
        category: true,
        image: true,
        details: true,
        barcode: true,
        created: true,
        featured: true,
        deal: true,
        price: true,
        warranty: true,
        reviews: { select: { stars: true, buyer: true } },
      },
    }),
    db.recordEntry.findMany({
      where: {
        kind: "gallery",
        OR: keys.map((id) => ({ data: { path: ["product"], equals: id } })),
      },
      orderBy: { id: "asc" },
    }),
    db.recordEntry.findMany({
      where: {
        kind: "merch",
        id: { in: keys.map((k) => "merch-" + k) },
        data: { path: ["allowExtension"], equals: true },
      },
      select: { id: true },
    }),
  ]);
  const hiddenReviews = new Set(
    (
      await db.recordEntry.findMany({
        where: {
          kind: "moderate",
          id: {
            in: products.flatMap((p) =>
              p.reviews.map((r) => "review:" + r.buyer + ":" + p.id),
            ),
          },
        },
      })
    )
      .filter((x) => (x.data as any).status !== "Approved")
      .map((x) => x.id),
  );
  const covered = new Set(eligible.map((row) => row.id));
  const byID = new Map(products.map((p) => [p.id, p]));
  return clean({
    total: rows[0]?.total || 0,
    items: rows
      .filter((r) => byID.has(r.id))
      .map(({ id, price, stock, rank }) => {
        const p = byID.get(id)!;
        const photos = media
          .filter((m) => (m.data as any).product === id)
          .map((m) => (m.data as any).image);
        return {
          ...p,
          reviews: p.reviews
            .filter((r) => !hiddenReviews.has("review:" + r.buyer + ":" + p.id))
            .map(({ stars }) => ({ stars })),
          allowExtension: covered.has("merch-" + id),
          photos,
          image:
            p.image === "/missing.svg" && photos.length ? photos[0] : p.image,
          ...(trade(role) ? { retailReference: Number(p.price) } : {}),
          price: Number(price),
          stock,
          rank,
        };
      }),
  });
}
