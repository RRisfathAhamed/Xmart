const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const root = "http://127.0.0.1:3017";
async function run() {
  const browser = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(5500);
    p.on("pageerror", (e) =>
      console.log("browser error", e.message.slice(0, 100)),
    );
    const visit = async (path) => {
      const r = await p.goto(root + path, { waitUntil: "domcontentloaded" });
      assert.equal(r.status(), 200);
      await p.waitForTimeout(40);
    };
    const shot = async (name) => {
      await p.waitForTimeout(740);
      await p.screenshot({
        path: "output/playwright/" + name + ".png",
        fullPage: true,
      });
    };
    const fill = async (name, value) =>
      p
        .locator('[name="' + name + '"]')
        .first()
        .fill(value);
    await visit("/");
    await shot("home");
    await p.getByLabel("Search", { exact: true }).click();
    await fill("q", "iphone");
    await p.keyboard.press("Enter");
    await p.waitForURL("**/search?q=iphone");
    await shot("search");
    await visit("/product/iphone");
    await shot("product");
    await p.locator(".buy .solid").click();
    await visit("/cart");
    await p.getByRole("heading", { name: "Shopping cart" }).waitFor();
    await visit("/admin/login");
    await fill("email", "admin@xmart.local");
    await fill("password", process.env.ADMIN_PASSWORD);
    await p.locator("form button.solid").click();
    await p.waitForURL("**/admin");
    console.log("Admin signed in");
    let failures = [],
      checks = 0;
    for (const width of [320, 360, 375, 390, 430, 768, 1024, 1280, 1440]) {
      await p.setViewportSize({ width, height: 850 });
      for (const path of [
        "/",
        "/shop",
        "/product/iphone",
        "/wholesale/register",
        "/account",
        "/admin",
        "/admin/products",
        "/admin/brands",
        "/admin/couriers",
        "/admin/product",
        "/admin/inventory",
        "/admin/purchase",
        "/admin/suppliers",
        "/pos/collections",
        "/admin/customers",
        "/admin/reports",
        "/admin/settings",
        "/admin/orders",
        "/admin/coupon",
        "/admin/staff",
        "/admin/gallery",
        "/admin/finance",
        "/admin/returns",
        "/admin/activity",
        "/admin/bulk",
        "/pos/new",
        "/pos/drawer",
        "/pos/orders",
        "/pos/reports",
        "/account/edit",
        "/account/orders",
        "/account/addresses",
        "/account/returns",
        "/account/settings",
        "/account/wishlist",
        "/account/billing",
        "/account/wholesale",
        "/pos",
        "/register",
        "/checkout",
        "/cart",
        "/support",
        "/faq",
        "/shipping",
        "/stores",
        "/warranty",
        "/refunds",
        "/about",
        "/contact",
        "/privacy",
        "/terms",
        "/warranty-policy",
        "/forgot-password",
        "/admin/support",
        "/account/notifications",
        "/account/reviews",
        "/account/payments",
        "/categories",
        "/brands",
        "/search?q=iphone",
        "/wishlist",
        "/deals",
        "/compare",
        "/login",
      ]) {
        await visit(path);
        const diff = await p.evaluate(
          () => document.body.scrollWidth - innerWidth,
        );
        if (diff > 0) failures.push([path, width, diff]);
        checks++;
        if (
          [390, 768, 1024, 1440].includes(width) &&
          [
            "/",
            "/admin",
            "/cart",
            "/shop",
            "/checkout",
            "/product/iphone",
            "/account",
            "/wholesale/register",
          ].includes(path)
        )
          await shot("view" + width + path.replaceAll("/", "-"));
      }
      console.log(width, failures);
    }
    console.log(checks, "checked");
    assert.deepEqual(failures, []);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
