import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { cookies } from "next/headers";
import { session, db } from "../db";
import { allowed } from "../access";

export const runtime = "nodejs";
let busy = 0;
const fail = (status: number, message: string) =>
  new Response(message, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function POST(req: Request) {
  if (
    !URL.canParse(req.headers.get("origin") || "") ||
    new URL(req.headers.get("origin")!).host !== req.headers.get("host") ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail(403, "Access denied");
  const u = await session(),
    token = (await cookies()).get("xmart")?.value;
  if (!u || !token) return fail(401, "Sign in to download this document.");
  const { ids, format } = (await req.json().catch(() => null)) || {};
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 200 ||
    ids.some(
      (i) => typeof i !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(i),
    ) ||
    new Set(ids).size !== ids.length ||
    !["A5", "80mm", "label"].includes(format)
  )
    return fail(400, "Choose up to 200 distinct documents.");
  const labels = format === "label";
  if (labels ? !allowed(u, "tracking") : ids.length !== 1)
    return fail(403, "Access denied");
  const rows = await db.sale.findMany({
    where: { id: { in: ids } },
    select: { agent: true, channel: true, buyer: true },
  });
  if (
    rows.length !== ids.length ||
    rows.some(
      (o) =>
        u.role !== "Admin" &&
        (u.role === "Sales"
          ? !(
              (o.channel === "Web" && allowed(u, "orders")) ||
              (o.agent === u.id &&
                ["home", "reports", "drawer"].some((k) => allowed(u, k)))
            )
          : o.buyer !== u.id),
    )
  )
    return fail(403, "This document is unavailable.");
  if (busy >= 2)
    return fail(429, "Two PDFs are being prepared. Please retry shortly.");
  busy++;
  let browser;
  try {
    const executablePath = [
      process.env.XMART_BROWSER,
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
      "/usr/bin/chromium",
      "/usr/bin/google-chrome",
    ].find((v) => v && existsSync(v));
    browser = await chromium.launch({ executablePath, timeout: 12000 });
    const base = "http://127.0.0.1:" + (process.env.PORT || "3017");
    const page = await browser.newPage({
      reducedMotion: "reduce",
      serviceWorkers: "block",
    });
    await page
      .context()
      .addCookies([{ url: base, name: "xmart", value: token, httpOnly: true }]);
    const path = "/invoice/" + ids[0];
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      return url.origin === base &&
        route.request().method() === "GET" &&
        (url.pathname === path ||
          url.pathname.startsWith("/_next/static/") ||
          url.pathname === "/file" ||
          /\.webp$/i.test(url.pathname))
        ? route.continue()
        : route.abort();
    });
    const params = new URLSearchParams(
      labels ? { label: "1", batch: ids.join(",") } : { format },
    );
    const response = await page.goto(base + path + "?" + params, {
      timeout: 20000,
      waitUntil: "domcontentloaded",
    });
    if (!response?.ok() || new URL(page.url()).pathname !== path)
      return fail(
        409,
        "The order or its tracking information changed. Refresh and try again.",
      );
    await page.waitForSelector(
      labels
        ? ".waybill"
        : format === "A5"
          ? '.invoice[data-ready="yes"] .xmPreview .xmSheet'
          : '.invoice[data-ready="yes"] .roll',
      { timeout: 15000 },
    );
    if (labels && (await page.locator(".waybill").count()) !== ids.length)
      return fail(409, "Check the selected tracking numbers.");
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(
          document.querySelectorAll<HTMLImageElement>(".invoice img"),
        ).map((img) =>
          img.decode().catch(() => {
            if (img.closest(".trackingLabel,.xmTitle"))
              throw Error("Barcode missing");
          }),
        ),
      );
      await new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
    });
    const bytes = await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
    });
    const filename = labels
      ? ids.length > 1
        ? "XMART-courier-" + ids.length
        : "Courier-" + ids[0]
      : ids[0] + "-" + format;
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="' + filename + '.pdf"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    console.error(
      "PDF generation failed",
      e instanceof Error ? e.message : "render error",
    );
    return fail(503, "Could not create the PDF. Retry or use Print / PDF.");
  } finally {
    await browser?.close().catch(() => {});
    busy--;
  }
}
