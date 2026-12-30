const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  try {
    const c = await b.newContext({
        viewport: { width: 1280, height: 800 },
        reducedMotion: "reduce",
      }),
      p = await c.newPage(),
      other = await c.newPage(),
      root = "http://127.0.0.1:3017";
    p.setDefaultTimeout(5000);
    other.setDefaultTimeout(5000);
    await other.goto(root + "/shop");
    await p.goto(root + "/product/iphone");
    await p.waitForTimeout(400);
    await p.locator("#bundle").scrollIntoViewIfNeeded();
    await p.locator(".docked").waitFor();
    assert.equal(
      await p
        .locator(".docked")
        .evaluate((el) => getComputedStyle(el).position),
      "fixed",
    );
    await p.locator(".buy .solid").click();
    await other.locator("[aria-label=Cart] b").waitFor();
    assert.equal(await other.locator("[aria-label=Cart] b").innerText(), "1");
    await p.locator(".buy .solid").click();
    await other.locator("[aria-label=Cart]").click();
    await other
      .locator(".cartline .counter b")
      .filter({ hasText: "2" })
      .first()
      .waitFor();
    await other.keyboard.press("Escape");
    await p.setViewportSize({ width: 375, height: 812 });
    await p.goto(root + "/wholesale/register");
    await p.waitForTimeout(450);
    await p.locator(".footerToggle").first().click();
    await p.locator(".links a[href='/deals']").waitFor();
    console.log(
      "Cross-tab badge and quantity, reduced motion, purchase dock and footer accordion passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
