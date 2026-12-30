const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  try {
    const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
    const shot = async (s) => {
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(1300);
      await p.screenshot({
        path: "output/playwright/" + s + ".png",
        fullPage: true,
      });
    };
    await p.goto("http://127.0.0.1:3017/wholesale/register");
    await shot("wholesale");
    await p.goto("http://127.0.0.1:3017/");
    await p.getByLabel("Search", { exact: true }).click();
    await p.locator("[name=q]").fill("iphone");
    await shot("suggestions");
    for (const width of [320, 768, 1024]) {
      await p.setViewportSize({ width, height: 860 });
      await p.goto("http://127.0.0.1:3017/");
      await shot("home-" + width);
    }
  } finally {
    await b.close();
  }
})();
