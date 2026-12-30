const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1024, height: 760 } });
    for (const mode of ["light", "dark"]) {
      await p.goto("http://127.0.0.1:3017/", { waitUntil: "domcontentloaded" });
      const mark = p.locator(".loader");
      await mark.evaluate((el) => {
        for (let anim of el.getAnimations({ subtree: true })) {
          anim.pause();
          anim.currentTime = 425;
        }
      });
      assert.equal(await mark.locator("img:visible").count(), 1);
      assert.ok(
        (await mark.locator("img:visible").getAttribute("src")).includes(mode),
      );
      await p.screenshot({
        path: "output/playwright/open-" + mode + ".png",
        clip: { x: 310, y: 280, width: 404, height: 200 },
      });
      await mark.evaluate((el) =>
        el.getAnimations({ subtree: true }).forEach((anim) => anim.finish()),
      );
      await mark.waitFor({ state: "hidden" });
      await p.waitForTimeout(350);
      await p.mouse.move(500, 350);
      await p.mouse.wheel(0, 220);
      await p.waitForTimeout(650);
      let y = await p.evaluate(() => scrollY);
      assert.ok(y > 190 && y < 300);
      await p.mouse.wheel(0, -220);
      await p.waitForTimeout(650);
      assert.equal(await p.evaluate(() => scrollY), 0);
      await p.locator(".themeSwitch:visible").first().click();
      await p.waitForTimeout(650);
      console.log(mode, "opening, scroll and theme passed");
    }
  } finally {
    await browser.close();
  }
})();
