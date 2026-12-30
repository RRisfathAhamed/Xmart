import { browse } from "../catalog";
import { session } from "../db";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  return Response.json(await browse(params, (await session())?.role), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
