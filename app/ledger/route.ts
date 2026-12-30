import { allowed } from "../access";
import { db, session } from "../db";
import type { Prisma } from "@prisma/client";
export async function GET(request: Request) {
  if (!allowed(await session(), "inventory"))
    return new Response(null, { status: 403 });
  const q = new URL(request.url).searchParams;
  const where: Prisma.MovementWhereInput = {};
  for (const k of ["product", "warehouse", "reason"] as const)
    if (q.get(k)) where[k] = { contains: q.get(k)!, mode: "insensitive" };
  const from = Date.parse(q.get("from") + "T00:00:00+05:30"),
    until = Date.parse(q.get("until") + "T23:59:59.999+05:30");
  where.created = {
    ...(from ? { gte: new Date(from) } : {}),
    ...(until ? { lte: new Date(until) } : {}),
  };
  const keys = [
    "id",
    "product",
    "warehouse",
    "before",
    "after",
    "actor",
    "reason",
    "created",
  ];
  const sort = keys.includes(q.get("sort")!) ? q.get("sort")! : "id";
  const orderBy = {
    [sort]: q.get("asc") === "true" ? ("asc" as const) : ("desc" as const),
  };
  if (q.has("export")) {
    const excel = await import("exceljs");
    const book = new excel.Workbook(),
      sheet = book.addWorksheet("Stock movements");
    sheet.columns = keys.map((k) => ({ header: k, key: k, width: 24 }));
    sheet.addRows(await db.movement.findMany({ where, orderBy }));
    return new Response(new Uint8Array(await book.xlsx.writeBuffer()), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": "attachment; filename=movements.xlsx",
        "Cache-Control": "private, no-store",
      },
    });
  }
  const [rows, total] = await db.$transaction([
    db.movement.findMany({
      where,
      orderBy,
      skip: 20 * Math.max(0, Math.floor(+q.get("page")! || 0)),
      take: 20,
    }),
    db.movement.count({ where }),
  ]);
  return Response.json(
    { rows, total },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
