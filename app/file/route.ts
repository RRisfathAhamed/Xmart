import { db, session } from "../db";
import { allowed } from "../access";
import { readFile } from "fs/promises";
export async function GET(req: Request) {
  const name = new URL(req.url).searchParams.get("id") || "";
  if (!/^(public|private)-[a-f0-9]{32}\.(webp|pdf)$/.test(name))
    return new Response(null, { status: 403 });
  if (name.startsWith("private")) {
    const user = await session();
    if (user?.role !== "Admin") {
      const fileUrl = "/file?id=" + name;
      const document =
        allowed(user, "customers") &&
        (await db.customer.findFirst({
          where: {
            role: { notIn: ["Admin", "Sales"] },
            profile: { path: ["document"], equals: fileUrl },
          },
          select: { id: true },
        }));
      const photo =
        allowed(user, "returns") &&
        (await db.recordEntry.findFirst({
          where: { kind: "return", data: { path: ["photo"], equals: fileUrl } },
          select: { id: true },
        }));
      const proof=allowed(user,"slips")&&allowed(user,"orders")?await db.recordEntry.findFirst({where:{kind:"bankProof",data:{path:["slip"],equals:fileUrl}}}):null
      const slip =
        allowed(user, "orders") && allowed(user,"slips") &&
        (await db.sale.findFirst({
          where: {
            ...(proof?{id:(proof.data as any).invoice}:{channel:"Web",info:{path:["slip"],equals:fileUrl}}),
            OR: [{ agent: null }, { agent: user!.id }],
          },
          select: { id: true },
        }));
      if (!document && !photo && !slip)
        return new Response(null, { status: 403 });
    }
  }
  return new Response(new Uint8Array(await readFile("private/" + name)), {
    headers: {
      "Content-Type": name.endsWith("pdf") ? "application/pdf" : "image/webp",
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
    },
  });
}
