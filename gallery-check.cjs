const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
const qa = process.env.DATABASE_URL.endsWith("?schema=qa"),
  root = "http://127.0.0.1:" + (qa ? 3024 : 3017);
(async () => {
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(9000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const snap = async (name) => {
    await p.waitForTimeout(420);
    await p.screenshot({ path: "output/playwright/gallery-" + name + ".png" });
  };
  try {
    assert.equal((await p.request.get(root + "/media-library")).status(), 403);
    await p.goto(root + "/admin/login");
    await p.waitForTimeout(450);
    await p.fill("[name=email]", "admin@xmart.local");
    await p.fill("[name=password]", process.env.ADMIN_PASSWORD);
    await click("Sign In");
    await p.waitForURL(root + "/admin");
    await p.goto(root + "/admin/gallery");
    const cards = p.locator(".libCard");
    await cards.first().waitFor();
    if (!qa) await snap("desktop");
    await click("List view");
    await p.locator(".libList").waitFor();
    await click("Grid view");
    await p.getByLabel("Search gallery").fill("iphone");
    await p.waitForTimeout(800);
    await cards.first().click();
    await p.locator(".libModal[open]").waitFor();
    await click("Toggle zoom");
    await click("Toggle zoom");
    await click("Image 006");
    await click("Image 001");
    if (!qa) await snap("preview");
    await p.keyboard.press("Escape");
    await p.getByLabel("Search gallery").fill("");
    await p.waitForTimeout(600);
    await click("Upload images");
    const file = (name) => ({
      name: name + ".webp",
      mimeType: "image/webp",
      buffer: fs.readFileSync("public/adapter.webp"),
    });
    const input = p.locator(".libDrop input");
    await input.setInputFiles([file("bad"), file("dup_001"), file("dup_001")]);
    assert.equal(await p.locator(".libError").count(), 3);
    assert.ok(await p.locator(".libSave button").isDisabled());
    await click("Close gallery dialog");
    if (qa) {
      const key = "QAPhoto" + Date.now();
      await click("Upload images");
      await input.setInputFiles([file(key + "_001"), file(key + "_002")]);
      await click("Save images (2)");
      await p.locator(".libNotice").waitFor();
      await p.getByLabel("Search gallery").fill(key);
      await cards.filter({ hasText: key }).click();
      await click("Image 002");
      await input.setInputFiles("public/battery.webp");
      await click("Replace image");
      await p
        .locator(".libNotice")
        .filter({ hasText: key + "_002 saved" })
        .waitFor();
      await p.reload();
      await p.getByLabel("Search gallery").fill(key);
      await cards.filter({ hasText: key }).waitFor();
      const res = await (
        await p.request.get(root + "/media-library?filter=unlinked&q=" + key)
      ).json();
      assert.equal(res.items[0].n, 2);
      assert.ok((await p.request.get(root + res.items[0].slots["002"])).ok());
      console.log(
        "QA batch, replacement, persistence and unlinked photos passed",
      );
    } else {
      for (let width of [1024, 768, 390, 320]) {
        await p.setViewportSize({ width, height: 840 });
        await p.waitForTimeout(350);
        if (width === 390) await snap("mobile");
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          String(width),
        );
        await cards.first().click();
        await p.waitForTimeout(300);
        assert.ok(
          await p
            .locator(".libModal")
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        );
        await p.keyboard.press("Escape");
      }
    }
    console.log("Passed", root);
  } catch (e) {
    console.error(
      e.message.slice(0, 420),
      (await p.locator("body").innerText()).slice(-280),
    );
    process.exitCode = 1;
  } finally {
    await b.close();
  }
})();
