import { db } from "../db";
export const dynamic = "force-dynamic";
// Share a single revision check between connected tabs in this process.
let last = 0,
  revision = "";
async function latest() {
  if (Date.now() - last > 2500) {
    last = Date.now();
    const [movement, audit] = await Promise.all([
      db.movement.findFirst({ orderBy: { id: "desc" }, select: { id: true } }),
      db.recordEntry.findFirst({
        where: { kind: "audit" },
        orderBy: { created: "desc" },
        select: { id: true },
      }),
    ]);
    revision = movement?.id + "-" + audit?.id;
  }
  return revision;
}
export async function GET(req: Request) {
  let timer: ReturnType<typeof setInterval>,
    ended = false;
  function stop() {
    ended = true;
    clearInterval(timer);
  }
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      let previous = "";
      async function ping() {
        try {
          const current = await latest();
          if (ended) return;
          controller.enqueue(
            encoder.encode(
              previous && previous !== current
                ? "data: refresh\n\n"
                : ": alive\n\n",
            ),
          );
          previous = current;
        } catch {
          stop();
          controller.close();
        }
      }
      timer = setInterval(ping, 3500);
      req.signal.addEventListener("abort", stop, { once: true });
      void ping();
    },
    cancel: stop,
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
