import { Prisma } from "@prisma/client";
import { db, session } from "../db";
import { allowed } from "../access";
export async function GET(req: Request) {
  const viewer = await session();
  if (!allowed(viewer, "gallery") && !allowed(viewer, "products"))
    return new Response(null, { status: 403 });
  const params = new URL(req.url).searchParams;
  const term = (params.get("q") || "").trim().slice(0, 160),
    page = Math.min(
      1000000,
      Math.max(1, parseInt(params.get("page") || "") || 1),
    );
  const filter = params.get("filter"),
    sort = params.get("sort");
  const order =
    sort === "name"
      ? Prisma.sql`lower(name),id`
      : sort === "code"
        ? Prisma.sql`id`
        : Prisma.sql`updated desc,id`;
  const match =
    filter === "available"
      ? Prisma.sql`n>0`
      : filter === "missing"
        ? Prisma.sql`n=0`
        : filter === "multiple"
          ? Prisma.sql`n>1`
          : filter === "unlinked"
            ? Prisma.sql`name is null`
            : Prisma.sql`true`;
  const [result] = await db.$queryRaw<any[]>(Prisma.sql`
WITH uploads AS (
 SELECT data->>'product' code,jsonb_object_agg(right(id,3),data->>'image') photos,max(created) changed
 FROM "RecordEntry" WHERE kind='gallery' GROUP BY 1
), library AS (
 SELECT coalesce(p.id,u.code) id,p.name,p.brand,p.category,greatest(p.created,u.changed) updated,
 coalesce(u.photos,'{}'::jsonb) || CASE WHEN p.image<> '/missing.svg' AND p.image<>'' THEN jsonb_build_object('001',p.image) ELSE '{}'::jsonb END slots
 FROM "Product" p FULL JOIN uploads u ON p.id=u.code
 WHERE strpos(lower(concat_ws(' ',p.id,u.code,p.name,p.brand,p.category,p.barcode)),lower(${term}))>0
), photos AS (
 SELECT *, (select count(*)::int from jsonb_object_keys(slots)) n FROM library
), selected AS (SELECT * FROM photos WHERE ${match})
SELECT count(*)::int AS total,count(*) filter(where n=0)::int AS missing,count(*) filter(where n>1)::int AS multiple,
count(*) filter(where name is null)::int AS unlinked,
(select count(*)::int from selected) AS matches,
coalesce((select json_agg(r) from (select * from selected order by ${order} limit 24 offset ${(page - 1) * 24}) r),'[]') AS items FROM photos`);
  return Response.json(result, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
