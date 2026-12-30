const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => console.error(e.message));
    const visit = async (path) => {
      await p.goto("http://127.0.0.1:3017" + path);
      await p.waitForTimeout(500);
    };
    const toggle = async (theme) => {
      await p.locator(".themeSwitch:visible").first().click();
      await p.waitForTimeout(700);
      assert.equal(await p.locator("html").getAttribute("data-theme"), theme);
    };
    for (const width of [1280, 390]) {
      await p.setViewportSize({ width, height: 840 });
      await visit("/");
      if (width === 1280) await toggle("dark");
      for (const path of [
        "/",
        "/product/iphone",
        "/shop",
        "/stores",
        "/login",
        "/register",
        "/cart",
        "/wholesale/register",
      ]) {
        if (path != "/") await visit(path);
        if (path == "/stores")
          assert.equal(
            await p.locator(".branchList").first().locator("a").count(),
            3,
          );
        if (path == "/product/iphone") {
          await toggle("light");
          await toggle("dark");
          await p.screenshot({
            path: "output/playwright/dproduct" + width + ".png",
          });
        }
        if (path == "/shop") {
          await p.locator(".shopTile").first().hover();
          await p.locator(".peekButton").first().click();
          const d = p.locator(".productPreview[open]");
          await d.waitFor();
          await p.waitForTimeout(450);
          await d.screenshot({
            path: "output/playwright/dpeek" + width + ".png",
          });
          let r = await d.boundingBox();
          console.log(width, r);
          assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= width + 1);
          await p.keyboard.press("Escape");
        }
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        let bad = await p.evaluate(() => {
          const lum = (c) =>
            c
              .slice(0, 3)
              .map((i) => i / 255)
              .reduce(
                (v, x, i) =>
                  v +
                  [0.2126, 0.7152, 0.0722][i] *
                    (x < 0.04 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4),
                0,
              ) + 0.05;
          const issues = new Set();
          for (let e of document.querySelectorAll("body *")) {
            if (
              !e.offsetWidth ||
              !Array.from(e.childNodes).some(
                (n) => n.nodeType == 3 && n.textContent.trim(),
              )
            )
              continue;
            let s = getComputedStyle(e),
              fg = s.color.match(/[\d.]+/g);
            if (!fg) continue;
            for (let n = e; n; n = n.parentElement) {
              let st = getComputedStyle(n),
                bg = st.backgroundColor.match(/[\d.]+/g);
              if (!bg || st.backgroundImage != "none") break;
              if (bg[3] == 0) continue;
              let r = lum(bg) / lum(fg);
              if (Math.max(r, 1 / r) < 3.6)
                issues.add(
                  e.tagName +
                    "." +
                    e.className +
                    " " +
                    e.innerText.slice(0, 18) +
                    " " +
                    fg +
                    " on " +
                    bg,
                );
              break;
            }
          }
          return [...issues].slice(0, 5);
        });
        if (bad.length) console.log(path, bad);
      }
    }
  } finally {
    await b.close();
  }
})();
