const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const root = "http://127.0.0.1:3031",
  tag = String(Date.now()).slice(-8),
  product = "QA" + tag;
async function run() {
  const browser = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  const page = async () => {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => console.log(e.message.slice(0, 140)));
    return p;
  };
  const visit = async (p, s) => {
    const r = await p.goto(root + s);
    assert.equal(r.status(), 200);
    await p.waitForTimeout(200);
  };
  const fields = async (p, obj) => {
    for (const [key, val] of Object.entries(obj)) {
      let f = p.locator('[name="' + key + '"]').first();
      if (key === "file") await f.setInputFiles(val);
      else if ((await f.evaluate((x) => x.tagName)) === "SELECT")
        await f.selectOption(val);
      else await f.fill(String(val));
    }
  };
  const submit = async (p, name) => {
    const b = p.getByRole("button", { name, exact: true }).first();
    await Promise.all([p.waitForEvent("load"), b.click()]);
    await p.waitForTimeout(180);
  };
  const login = async (p) => {
    await visit(p, "/admin/login");
    await fields(p, {
      email: "admin@xmart.local",
      password: process.env.ADMIN_PASSWORD,
    });
    await submit(p, "Sign In");
    assert.ok(p.url().endsWith("/admin"));
  };
  const { PrismaClient } = require("@prisma/client"),
    db = new PrismaClient();
  const a = await page(),
    u = await page(),
    s = await page();
  const sample=new PrismaClient({datasourceUrl:process.env.DATABASE_URL.replace(/qa_erp_\d+$/,"qa")})
const settings=await sample.recordEntry.findUniqueOrThrow({where:{id:"settings"}})
await db.recordEntry.create({data:settings})
for(const where of [{email:"admin@xmart.local"},{email:{startsWith:"qa1",endsWith:"@example.test"}}]){
 const {id,...data}=await sample.customer.findFirstOrThrow({where})
 await db.customer.create({data})
}
await db.product.create({data:{id:"TEST",name:"TEST",details:"QA",barcode:"TEST",brand:"QA",image:"/phone0.webp",category:"Mobile Phones",price:300,trade:200,cost:100,inventory:{create:{warehouse:product,qty:2}}}})
await sample.$disconnect()
const prev = await db.recordEntry.findUniqueOrThrow({
    where: { id: "settings" },
  });
  try {
    await login(a);
await visit(a,"/admin/automation")
await a.locator("[name=daily]").check()
await a.locator("[name=time]").fill("00:00")
await submit(a,"Save automation")
await visit(a,"/admin/accounts")
await a.getByText("Costing and approval settings").click()
await a.locator("[name=costing]").selectOption("FIFO")
await a.locator("[name=enable]").check()
await submit(a,"Save accounting settings")
assert.ok(await db.recordEntry.findUnique({where:{id:"bookOpening"}}))
await a.getByText("New voucher or journal").click()
const v=a.locator("details").filter({hasText:"New voucher or journal"})
await fields(v,{debit:"Expenses",credit:"Cash",reference:"QA-V",amount:45,note:"QA test"})
await submit(a,"Post voucher")
console.log("Opening and voucher posted")
    await visit(a, "/admin/suppliers");
    if (!(await a.locator(".supplier input[name=name]").isVisible()))
      await a.locator(".supplier summary").first().click();
    await fields(a, {
      name: product,
      contact: "test@example.test",
      opening: 100,
    });
    await submit(a, "Create supplier");
    await a
      .locator("select[aria-label=Supplier]")
      .selectOption({ label: product });
    const tab = async (name) =>
      a.locator(".supplier .tabs").getByText(name, { exact: true }).click();
    await tab("Purchase order");
    await fields(a, {
      reference: product,
      qty: 4,
      unit: 102.5,
      warehouse: product,
    });
    await a.locator("[name=product]").selectOption({ index: 1 });
    await submit(a, "Issue purchase order");
    for (const [qty, reference] of [
      [2, "partial"],
      [2, "final"],
    ]) {
      await tab("Receive goods");
      await a.locator("[name=order]").selectOption({ index: 1 });
      await fields(a, { qty, reference });
      await submit(a, "Receive and update stock");
    }
    for (const action of ["Payment", "Credit"]) {
      await tab(action);
      await fields(a, { reference: product, method: "Cash", amount: 200 });
      await submit(a, "Record " + action.toLowerCase());
    }
    assert.match(await a.locator(".supplierStats").innerText(), /110/);
    await tab("Payment");
    await fields(a, { reference: "overpayment", method: "Bank", amount: 111 });
    await a
      .getByRole("button", { name: "Record payment", exact: true })
      .click();
    assert.ok(
      await a
        .locator(".supplier [name=amount]")
        .evaluate((el) => el.validity.rangeOverflow),
    );
    assert.equal(
      (await db.stock.findFirstOrThrow({ where: { warehouse: product } })).qty,
      6,
    );
    console.log(
      "Supplier opening, PO, two receipts, inventory, payment, credit and closing balance passed",
    );
    const pool=await db.recordEntry.findFirstOrThrow({where:{kind:"costPool"}})
assert.equal(pool.data.balance,61000)
await visit(a,"/admin/procurement")
await a.getByText("Match purchase invoice").click()
const bill=a.locator("details").filter({hasText:"Match purchase invoice"})
await fields(bill,{reference:"QA-Bill",amount:"205"})
await bill.locator("[name=entry]").selectOption({index:1})
await submit(a,"Record invoice")
await a.getByText("Return goods for supplier credit").click()
const ret=a.locator("details").filter({hasText:"Return goods for supplier credit"})
await fields(ret,{reference:"QA-RT",qty:"1",note:"QA"})
await ret.locator("[name=entry]").selectOption({index:1})
await submit(a,"Return and credit")
assert.equal((await db.stock.findFirstOrThrow({where:{warehouse:product}})).qty,5)
await visit(a,"/admin/traceability")
await fields(a,{reference:"QA-Lot",product:"TEST",warehouse:product,type:"Serial",serial:product})
await submit(a,"Register identifier")
console.log("Invoice match, supplier return, stock and serial passed")
const src = await db.customer.findFirstOrThrow({
      where: { email: { startsWith: "qa1", endsWith: "@example.test" } },
    });
    const clone = async (role, n) =>
      db.customer.create({
        data: {
          name: "QA " + product,
          role,
          email: n + product.toLowerCase() + "@example.test",
          phone: "+94" + n + tag,
          code: n + product,
          hash: src.hash,
          profile: src.profile,
        },
      });
    const sales = await clone("Sales", 6),
      buyer = await clone("Retail", 7);
    const signin = async (p, c, path) => {
      await visit(p, path);
      await fields(p, { email: c.email, password: "testing12345" });
      await submit(p, "Sign In");
    };
    await visit(a, "/admin/staff");
    const panel = a.locator(".staffRights").filter({ hasText: sales.email });
    await panel.locator("summary").click();
    for (const box of await panel
      .locator("input[type=checkbox][name^=grant_]:not([name=grant_reports])")
      .all())
      await box.uncheck();
    await Promise.all([
      a.waitForEvent("load"),
      panel.getByText("Save permissions").click(),
    ]);
    assert.deepEqual(
      (await db.customer.findUnique({ where: { id: sales.id } })).profile
        .permissions,
      ["reports"],
    );
    await signin(s, sales, "/pos");
    await visit(s, "/pos/orders");
    assert.ok(s.url().endsWith("/pos/reports"), s.url());
    console.log("Staff scope and protected order route passed");
    await visit(a,"/admin/staff")
    await panel.locator("summary").click()
    await panel.locator("[name=disabled]").check()
    await Promise.all([a.waitForEvent("load"),panel.getByText("Save permissions").click()])
    assert.equal(await db.session.count({where:{user:sales.id}}),0)
    await visit(s,"/pos/reports")
    await s.getByRole("button",{name:"Sign In",exact:true}).waitFor()
    console.log("Disabled staff session revoked and terminal locked")
    await db.recordEntry.update({
      where: { id: "settings" },
      data: {
        data: {
          ...prev.data,
          earnEvery: 100,
          pointValue: 1,
          extendedDeduction: 30,
        },
      },
    });
    await db.product.create({
      data: {
        id: product,
        name: product,
        details: "QA",
        image: "/phone0.webp",
        brand: "QA",
        category: "Mobile Phones",
        barcode: product,
        price: 1200,
        trade: 1000,
        cost: 500,
        warranty: 7,
        inventory: { create: { warehouse: "QA", qty: 3 } },
      },
    });
    await db.recordEntry.create({
      data: {
        id: "merch-" + product,
        kind: "merch",
        actor: sales.id,
        data: { extraDays: 30 },
      },
    });
    await signin(u, buyer, "/login");
    const purchase = async (redeem) => {
      await visit(u, "/product/" + product);
      await u.locator(".buy .solid").click();
      await u.waitForTimeout(400);
      await visit(u, "/checkout");
      for (let i = 0; i < 4; i++) {
        if (i === 3 && redeem) await u.getByLabel("Redeem points").fill("10");
        await u.getByRole("button", { name: "Continue", exact: true }).click();
      }
      await u.locator("#bill input[type=checkbox]").check();
      await u.getByRole("button", { name: "Place order" }).click();
      await u.waitForURL("**/invoice/*");
      return db.sale.findFirstOrThrow({
        where: { buyer: buyer.id },
        orderBy: { created: "desc" },
      });
    };
    const status = async (o, action) => {
      await visit(a, "/admin/orders");
      await Promise.all([
        a.waitForEvent("load"),
        a
          .locator("#order-" + o.id)
          .getByRole("button", { name: action, exact: true })
          .click(),
      ]);
    };
    const balance = async () =>
      (
        await db.recordEntry.findMany({
          where: { actor: buyer.id, kind: "points" },
        })
      ).reduce((sum, r) => sum + r.data.delta, 0);
    const o = await purchase(false);
    assert.equal(o.lines[0].extraDays, 30);
    for (const action of ["Confirmed", "Picking"]) await status(o, action);
    const scan = a.locator("#order-" + o.id + " .pickList");
    const barcode = scan.locator("input");
    await barcode.fill("wrong");
    await barcode.press("Enter");
    await scan.getByRole("alert").waitFor();
    await barcode.fill(product);
    await barcode.press("Enter");
    await scan.getByText("Picking · 1 of 1 units").waitFor();
    console.log("Physical pick validation and successful scan passed");
    for (const action of ["Packed", "Delivered"]) await status(o, action);
    assert.equal(await balance(), 12);
    console.log("Paid delivery earned 12 points");
    const second = await purchase(true);
    assert.equal(+second.total, 1190);
    assert.equal(await balance(), 2);
    a.once("dialog", (d) => d.accept());
    await status(second, "Cancel");
    assert.equal(await balance(), 12);
    console.log("Redemption and cancellation passed");
    await db.sale.update({
      where: { id: o.id },
      data: { updated: new Date(Date.now() - 9 * 86400000) },
    });
    await visit(u, "/account/returns");
    await fields(u, {
      claim: "Warranty",
      item: product,
      qty: 1,
      reason: "Inspect",
      file: "public/phone0.webp",
    });
    await submit(u, "Request return");
    await fields(u, {
      courier: "Standard",
      tracking: product,
      date: new Date().toISOString().slice(0, 10),
    });
    await submit(u, "Submit tracking");
    for (const status of ["Received", "Credit"]) {
      await visit(a, "/admin/returns");
      await fields(a, { notes: "Checked", status });
      await submit(a, "Update return");
    }
    const claim = await db.recordEntry.findFirstOrThrow({
      where: { actor: buyer.id, kind: "return" },
    });
    assert.equal(claim.data.amount, 840);
    assert.equal(await balance(), 0);
    console.log("Extended claim, 30% deduction and points reversal passed");
const journals=await db.recordEntry.findMany({where:{kind:"journal"}})
for(const j of journals)assert.equal(j.data.lines.reduce((s,x)=>s+x[1],0),0)
assert.ok(journals.some(j=>j.data.description.startsWith("Delivered")))
assert.ok(journals.some(j=>j.data.description.startsWith("Credit note")))
const reserved=journals.flatMap(j=>j.data.lines).filter(x=>x[0]==="Reserved").reduce((s,x)=>s+x[1],0)
assert.equal(reserved,0)
console.log("Balanced entries",journals.length)
await visit(a,"/admin/valuation")
await a.getByText("Stock ledger",{exact:true}).last().waitFor()
await visit(a,"/admin/automation")
await a.waitForTimeout(1000)
const ran=await db.recordEntry.findMany({where:{kind:"taskLog"}})
assert.ok(ran.some(r=>r.data.job==="backup"&&r.data.success&&!r.data.manual))
console.log("Verified scheduled backup")
const remaining=await db.recordEntry.findFirstOrThrow({where:{kind:"costPool",data:{path:["product"],equals:"TEST"}}})
assert.equal(remaining.data.balance,51000)
await visit(a,"/admin/procurement")
await fields(a,{reference:"QA-NEW",warehouse:"QA",product:"TEST",qty:3,amount:150,note:"QA"})
await a.locator("[name=supplier]").first().selectOption({index:1})
await submit(a,"Request approval")
await visit(a,"/admin/approvals")
await a.locator(".books summary").first().click()
await a.getByText("Waiting for another reviewer.").waitFor()
const reviewer=await clone("Admin",8)
await signin(s,reviewer,"/admin/login")
await visit(s,"/admin/approvals")
await s.locator(".books summary").first().click()
await s.locator("[name=note]").first().fill("QA decision")
await submit(s,"Approve")
assert.equal(await db.recordEntry.count({where:{kind:"decision"}}),1)
assert.equal(await db.recordEntry.count({where:{kind:"purchaseOrder"}}),2)
console.log("FIFO, separate reviewer and approved purchase order passed")
  } catch (e) {
    console.log(await a.locator(".error").allTextContents());for (const p of [a, s, u])
      console.log(p.url(), (await p.locator("body").innerText()).slice(0, 270));
    throw e;
  } finally {
    await db.recordEntry.update({
      where: { id: "settings" },
      data: { data: prev.data },
    });
    await db.$disconnect();
    await browser.close();
  }
}
if (!/schema=qa_erp_\d+$/.test(process.env.DATABASE_URL)) throw Error("QA only");
run().catch((e) => {
  console.error(e);
  process.exit(1);
});
