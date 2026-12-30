const { chromium } = require("playwright");
(async () => {
  const root = "http://127.0.0.1:3017";
  const browser = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
    headless: false,
    args: ["--start-maximized"],
  });
  const context = await browser.newContext({ viewport: null });
  const admin = await context.newPage();
  await admin.goto(root + "/admin/login");
  await admin.waitForTimeout(550);
  await admin.locator("[name=email]").first().fill("admin@xmart.local");
  await admin
    .locator("[name=password]")
    .first()
    .fill(process.env.ADMIN_PASSWORD);
  await admin.locator("form button.solid").click();
  await admin.waitForURL("**/admin");
  console.log("Admin dashboard opened");
  for (const route of ["/admin/staff", "/admin/bulk", "/pos", "/"]) {
    const page = await context.newPage();
    await page.goto(root + route);
    await page.waitForTimeout(500);
    console.log(
      route,
      page.url(),
      await page.locator("h1,h2").first().innerText(),
    );
  }
  await admin.bringToFront();
  context.on("page", () => {});
  function onClose() {
    if (!context.pages().length) browser.close();
  }
  context.pages().forEach((p) => p.on("close", onClose));
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
