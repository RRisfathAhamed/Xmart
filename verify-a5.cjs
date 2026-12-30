const assert = require("node:assert/strict");
module.exports = async function verify(page, count, lines) {
  const preview = page.locator(".xmPreview");
  await preview.waitFor();
  assert.doesNotMatch(await preview.innerText(), /[a-z]/, "A5 invoice must display uppercase text");
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.querySelectorAll(".xmPreview img")].map((img) =>
        img.decode(),
      ),
    );
  });
  const sheets = await preview.locator(".xmSheet").evaluateAll((list) =>
    list.map((el) => {
      const rect = (e) => e.getBoundingClientRect();
      const [header, body, footer] = el.children;
      const cents = (value) =>
        Math.round(
          Number(value.replace(/[^\d.]/g, "").replace(/^\./, "")) * 100,
        );
      return {
        sections: el.children.length,
        top: rect(header).height,
        bottom: rect(footer).top - rect(el).top,
        overflow: Math.max(
          rect(body.lastElementChild).bottom - rect(footer).top,
          footer.scrollHeight - footer.clientHeight,
          el.scrollWidth - el.clientWidth,
        ),
        billing: !!el.querySelector(".xmBilling"),
        carry: footer.querySelector(".xmCarry b")?.textContent,
        label: footer.querySelector(".xmPage")?.textContent,
        rows: [...body.querySelectorAll(".xmRow")].map((row) =>
          [...row.children].map((cell) => cell.textContent),
        ),
        subtotal: footer.querySelector(".xmSummary")
          ? cents(footer.querySelector(".xmSummary b").textContent)
          : null,
      };
    }),
  );
  let n = 0,
    running = 0;
  for (const [i, s] of sheets.entries()) {
    assert.equal(s.sections, 3);
    assert.equal(s.top, sheets[0].top);
    assert.ok(Math.abs(s.bottom - sheets[0].bottom) < 0.1);
    assert.ok(s.overflow <= 1, "overflow " + s.overflow);
    assert.ok(s.billing);
assert.equal(s.label,sheets.length>1?"PAGE "+String(i+1).padStart(2,"0")+" OF "+String(sheets.length).padStart(2,"0"):undefined);
assert.ok(s.rows.length);
    let sum = 0;
    for (const [serial, id, name, qty, rate, amount] of s.rows) {
      const value = Math.round(Number(amount.replaceAll(",", "")) * 100);
      assert.equal(
        value,
        Math.round(Number(rate.replaceAll(",", "")) * 100) * Number(qty),
      );
      if (lines) {
        assert.equal(id, lines[n].id);
        assert.ok(name.startsWith(lines[n].name));
        assert.equal(value, lines[n].qty * Math.round(lines[n].unit * 100));
      }
      sum += value;
      assert.equal(+serial, ++n);
    }
    running += sum;
    assert.equal(s.carry==null?null:Math.round(Number(s.carry.replaceAll(",",""))*100), i<sheets.length-1?running:null);
    assert.equal(s.subtotal, i === sheets.length - 1 ? running : null);
  }
  assert.equal(n, count);
  const pdf = await page.pdf({
    preferCSSPageSize: true,
    path: "output/playwright/a5-" + count + ".pdf",
  });
  assert.equal(
    (pdf.toString("latin1").match(/\/Type\s*\/Page\b/g) || []).length,
    sheets.length,
  );
  console.log(
    "A5 verified",
    count,
    sheets.map((s) => s.rows.length),
  );
  return sheets.length;
};
