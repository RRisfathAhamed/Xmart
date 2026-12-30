const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  try {
    const p = await b.newPage(),
      root = "http://127.0.0.1:3017",
      errors = [];
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e.message));
    const visit = async (path) => {
      await p.goto(root + path);
      await p.waitForTimeout(350);
    };
    const click = (s) => p.locator(s).first().click();
    const shot = async (name) => {
      await p.waitForTimeout(450);
      await p.screenshot({ path: "output/playwright/" + name + ".png" });
    };
    for (const width of [1440, 360, 375, 390, 430, 768, 1024, 1280]) {
      await p.setViewportSize({ width, height: 900 });
      await visit("/wholesale/register");
      assert.ok(
        await p.locator("body").evaluate((el) => el.scrollWidth <= innerWidth),
      );
      await shot("apply" + width);
      await click(".trade form .solid");
      assert.equal(
        await p.locator(".progressTrade h2").innerText(),
        "Business information",
      );
    }
    await visit("/product/iphone");
    await click(".themeSwitch");
    await p.reload();
    await p.waitForTimeout(450);
    assert.equal(await p.locator("html").getAttribute("data-theme"), "dark");
    await shot("dark-product");
    await click(".themeSwitch");
    await click(".buy .solid");
    assert.ok(await p.locator(".flight").count());
    await click(".buy .solid");
    const badge = p.locator("[aria-label=Cart] b");
    assert.equal(await badge.innerText(), "1");
    await p.getByText("Add Bundle to Cart").click();
    assert.equal(await badge.innerText(), "4");
    assert.equal(await p.getByText("Preview bag").count(), 0);
    await p.locator("header [aria-label=Cart]").press("ArrowDown");
    await shot("drawer");
    assert.equal(await p.locator(".bagRow").count(), 4);
    await click(".bagRow [aria-label=Increase]");
    assert.equal(await badge.innerText(), "4");
    await p.getByText("Remove", { exact: true }).first().click();
    await p.getByText("Confirm removal").click();
    assert.equal(await badge.innerText(), "3");
    await p.keyboard.press("Escape");
    await visit("/");
    await click(".alertsTrigger");
    await shot("bell");
    if (await p.getByText("Mark all as read").count()) {
      const mark = p.getByText("Mark all as read");
      if (await mark.isEnabled()) await mark.click();
      await p.getByText("0 unread").waitFor();
      await p.getByText("Clear all", { exact: true }).click();
      await p.getByText("Confirm clear all").click();
      await p.getByText("You’re up to date.").waitFor();
    }
    await p.setViewportSize({ width: 360, height: 800 });
    await visit("/shop");
    assert.equal(await badge.innerText(), "3");
    assert.equal(await p.locator(".bottomNav a[href='/cart']").count(), 0);
    await p.locator("article .add:enabled").first().click();
    assert.equal(await p.getByText("Preview bag").count(), 0);
    await p.locator("header [aria-label=Cart]").press("ArrowDown");
    await shot("sheet");
    await p.keyboard.press("Escape");
    await click("header a[href='/cart']");
    await p.locator(".cartline").first().waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Distinct cart badge, bundle, removal, mobile sheet, notification panel and registration layout passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
