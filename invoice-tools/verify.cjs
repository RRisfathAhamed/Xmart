const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const verify = require("../verify-a5.cjs"),
  { pathToFileURL } = require("url");
(async () => {
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  try {
    const p = await b.newPage({ offline: true });
    p.on("pageerror", (e) => console.log(e.message.slice(0, 200)));
    p.setDefaultTimeout(5000);
    await p.goto(pathToFileURL("output/invoices/XMART-A5.html").href);
    const original = require("./data.json");
    for (let count of [1, 8, 9, 60, 17]) {
      const input = {
        ...original,
        lines: Array.from({ length: count }, (_, i) => original.lines[i % 17]),
      };
      await p.evaluate((data) => window.renderInvoice(data), input);
      await p.waitForFunction(
        (n) =>
          !document.querySelector("button").disabled &&
          document.querySelectorAll(".xmPreview .xmRow").length === n,
        count,
      );
      const pages = await verify(p, count, input.lines);
      if (count === 17) {
        assert.equal(pages, 2);
        const summary = await p.locator(".xmPreview .xmSummary").innerText();
        console.log(summary);
        assert.match(summary, /30,600.00/);
        assert.match(summary, /29,480.00/);
        assert.doesNotMatch(summary, /Balance Due|Amount Paid/);
        await p.pdf({
          preferCSSPageSize: true,
          path: "output/invoices/INV_W000123.pdf",
        });
      } else if (count < 10) assert.equal(pages, 1);
    }
    await p.goto(pathToFileURL("output/invoices/XMART-Multipage.html").href);
    const lines = await p.evaluate(() => window.invoiceData.lines);
    assert.equal(await verify(p, 25, lines), 2);
    const firstCount = await p.locator(".xmPreview .xmSheet").first().locator(".xmRow").count();
    assert.equal(await p.locator(".xmPreview .xmCarry b").textContent(), (1800*firstCount).toLocaleString("en-US",{minimumFractionDigits:2}));
    assert.equal(
      await p.locator(".xmPreview .xmSummary b").last().textContent(),
      "43,880.00",
    );
    await p.pdf({
      preferCSSPageSize: true,
      path: "output/invoices/XMART-Multipage.pdf",
    });
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
