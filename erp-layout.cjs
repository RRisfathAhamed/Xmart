const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const qa = process.env.DATABASE_URL.endsWith("?schema=qa"),
  root = "http://127.0.0.1:" + (qa ? 3026 : 3017);
(async () => {
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(45000);
  const errors = [];
  p.on("pageerror", (e) => errors.push([p.url(), e.message.slice(0, 140)]));
  const visit = async (path) => {
    const r = await p.goto(root + path, { waitUntil: "domcontentloaded" });
    assert.equal(r.status(), 200);
    await p.waitForTimeout(420);
  };
  const submit = async (name) => {
    await Promise.all([
      p.waitForEvent("load"),
      p.getByRole("button", { name, exact: true }).first().click(),
    ]);
    await p.waitForTimeout(450);
  };
  try {
    await visit("/admin/login");
    await p.fill("[name=email]", "admin@xmart.local");
    await p.fill("[name=password]", process.env.ADMIN_PASSWORD);
    await submit("Sign In");
    assert.equal(p.url(), root + "/admin");
    if (qa) {
      let n = "QA" + Date.now();
      await visit("/admin/categories");
      await p.locator(".workPanel summary").first().click();
      await p.locator("[name=name]").first().fill(n);
      await submit("Create category");
      await visit("/categories");
      await p.getByText(n, { exact: true }).waitFor();
      console.log("Category published");
      n = "Hero" + Date.now();
      await visit("/admin/cms");
      await p.locator("[name=title]").fill(n);
      await submit("Save content");
      await visit("/");
      assert.ok(!(await p.locator("body").innerText()).includes(n));
      await visit("/admin/cms");
      await p.selectOption("[name=state]", "Publish");
      await submit("Save content");
      await visit("/");
      await p.getByText(n, { exact: true }).waitFor();
      await visit("/admin/cms");
      await p.selectOption("[name=state]", "Unpublish");
      await submit("Save content");
      await visit("/");
      assert.ok(!(await p.locator("body").innerText()).includes(n));
      console.log("Draft, publish and unpublish passed");
      await visit("/admin/staff");
      await p.locator(".newRole summary").first().click();
      await p
        .getByLabel("Start with a permission template")
        .selectOption("Inventory Manager");
      assert.ok(
        await p.locator(".newRole [name=grant_inventory]").first().isChecked(),
      );
      assert.ok(
        !(await p
          .locator(".newRole [name=grant_settings]")
          .first()
          .isChecked()),
      );
      console.log("Inventory permission template passed");
      await visit("/admin/payments");
      const download = p.waitForEvent("download");
      await p.getByRole("button", { name: "CSV", exact: true }).first().click();
      assert.ok((await download).suggestedFilename().endsWith(".csv"));
      const order = p.locator("tbody a").first();
      const invoice = await order.innerText();
      await order.click();
      await p.getByText("Order timeline & internal notes").first().click();
      await p.locator("[name=note]").first().fill(n);
      await submit("Add note");
      await p.getByText("Order timeline & internal notes").first().click();
      assert.ok((await p.locator("body").innerText()).includes(n));
      console.log(
        "Payment export, linked order, internal note passed",
        invoice,
      );
      await visit("/admin/marketing");
      await p.fill("[name=title]", n);
      await p.fill("[name=copy]", "Demo only");
      await p.selectOption("[name=state]", "Publish");
      await submit("Save content");
      await visit("/");
      await p.locator(".storePromo").filter({ hasText: n }).waitFor();
      await visit("/admin/marketing");
      await p.selectOption("[name=state]", "Unpublish");
      await submit("Save content");
      await visit("/");
      assert.equal(await p.locator(".storePromo").count(), 0);
      console.log("Campaign publish and removal passed");
    } else {
      const paths=["/admin",...["automation","accounts","valuation","procurement","documents","traceability","approvals"].map(k=>"/admin/"+k)]
console.log(paths.join(" "));
      for (const w of [320, 768, 1440]) {
        await p.evaluate(w=>localStorage.setItem("theme",w===768?"light":"dark"),w);await p.setViewportSize({ width: w, height: 920 });
        for (const path of [
          ...new Set([...paths, "/admin/product", "/pos", "/pos/orders"]),
        ]) {
          await visit(path); if(paths.slice(1).includes(path))await p.locator(".controlHero").waitFor();
          if (!(await p.locator(".office").count()))
            errors.push([path, "missing office"]);
          const dx = await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          );
          if (dx > 0) errors.push([path, w, dx]);
const poor=await p.evaluate(()=>{
function light(color){
 const rgb=color.match(/[\d.]+/g).slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
 return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]
}
const result=[]
for(const el of document.querySelectorAll(".officeContent h1,.controlDesk h3,.controlDesk input:not([type=checkbox],[type=file]),.controlDesk select,.controlDesk textarea,.boardGrid h3,.latestOrder mark,.boardTools select")){
 if(!el.getClientRects().length)continue
 const fg=getComputedStyle(el).color
 let node=el
 while(node&&getComputedStyle(node).backgroundColor==="rgba(0, 0, 0, 0)")node=node.parentElement
 const bg=node?getComputedStyle(node).backgroundColor:"rgb(255,255,255)"
 const a=light(fg),b=light(bg)
 if((Math.max(a,b)+.05)/(Math.min(a,b)+.05)<4.5)result.push([el.tagName,fg,bg])
}
return result
})
if(poor.length)errors.push([path,w,poor])
          if (
            [1440, 320].includes(w) &&
            [
              "/admin",
              "/admin/products",
              "/admin/settings",
              "/admin/cms","/admin/accounts","/admin/automation","/admin/procurement",
            ].includes(path)
          )
            await p.screenshot({timeout:45000,animations:"disabled",
              path:
                "output/playwright/erp" +
                w +
                path.replaceAll("/", "-") +
                ".png",
            });
        }
        console.log(w, errors);
      }
      for (const path of [
        "/",
        "/categories",
        "/about",
        "/shop",
        "/product/iphone",
      ])
        await visit(path);
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log(
      "FAIL",
      p.url(),
      e.message.slice(0, 350),
      (await p.locator("body").innerText()).slice(-380),
    );
    process.exitCode = 1;
  } finally {
    await b.close();
  }
})();
