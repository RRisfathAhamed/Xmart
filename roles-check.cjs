const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { PrismaClient } = require("@prisma/client");
if (!process.env.DATABASE_URL.endsWith("?schema=qa")) throw Error("QA only");
const db = new PrismaClient(),
  root = "http://127.0.0.1:3023",
  tag = String(Date.now()).slice(-8),
  role = "Counter " + tag,
  email = "counter" + tag + "@example.test";
(async () => {
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  const a = await b.newPage(),
    s = await b.newPage({ viewport: { width: 390, height: 844 } });
  for (const p of [a, s]) p.setDefaultTimeout(14000);
  async function visit(p, url) {
    await p.goto(root + url);
    await p.waitForTimeout(400);
  }
  async function fill(loc, obj) {
    for (const [key, v] of Object.entries(obj))
      await loc
        .locator('[name="' + key + '"]')
        .first()
        .fill(v);
  }
  async function submit(p, loc, label) {
    await Promise.all([
      p.waitForEvent("load"),
      loc.getByRole("button", { name: label, exact: true }).click(),
    ]);
    await p.waitForTimeout(370);
  }
  const login = async (p, path, mail, pw) => {
    await visit(p, path);
    await fill(p, { email: mail, password: pw });
    await submit(p, p, "Sign In");
  };
  try {
    await login(
      a,
      "/admin/login",
      "admin@xmart.local",
      process.env.ADMIN_PASSWORD,
    );
    await visit(a, "/admin/staff");
    const creator = a.locator(".newRole").filter({ hasText: "Create role" });
    await creator.locator("summary").click();
    await fill(creator, { name: role });
    for (const k of ["home", "new", "orders", "slips", "inventory"])
      await creator.locator("[name=grant_" + k + "]").check();
    await submit(a, creator, "Save role");
    const add = a.locator(".newRole").filter({ hasText: "Add staff member" });
    await add.locator("summary").click();
    await fill(add, {
      name: role,
      email,
      phone: "+945" + tag,
      password: "testing12345",
    });
    await add.locator("[name=roleId]").selectOption({ label: role });
    await submit(a, add, "Create sales account");
    await a.locator(".staffRights").filter({ hasText: email }).waitFor();
    await login(s, "/pos", email, "testing12345");
    await s.locator(".split").waitFor();
    await visit(s, "/admin/inventory");
    await s.locator(".office").waitFor();
    assert.ok(s.url().endsWith("/admin/inventory"));
    await visit(s, "/admin/staff");
    assert.ok(!s.url().endsWith("/admin/staff"));
    await visit(s, "/admin/customers");
    assert.ok(!s.url().endsWith("/admin/customers"));
    console.log(
      "Role creation, assignment, inventory access and staff/customer restrictions passed",
    );
    await visit(s, "/pos/new");
    const retail = "till" + tag + "@example.test";
    await fill(s, {
      name: "Till " + tag,
      email: retail,
      phone: "+949" + tag,
      whatsapp: "+949" + tag,
      address: "QA Street",
      city: "Colombo",
      password: "testing12345",
    });
    await s.locator("[name=district]").selectOption("Colombo");
    await submit(s, s, "Save customer");
    const customer = await db.customer.findUniqueOrThrow({
      where: { email: retail },
    });
    assert.equal(customer.role, "Retail");
    assert.equal(
      await s.locator(".split select").first().inputValue(),
      String(customer.id),
    );
    console.log("Retail signup and selected customer passed");
    const source = await db.sale.findFirstOrThrow({
      where: {
        channel: "Web",
        info: { path: ["payment"], equals: "Bank Transfer" },
      },
    });
    const sale = await db.sale.create({
      data: {
        buyer: customer.id,
        status: "Payment pending",
        channel: "Web",
        paid: false,
        info: { ...source.info, slip: null, name: customer.name },
        lines: source.lines,
        total: source.total,
      },
    });
    await visit(s, "/pos/orders");
    const panel = s.locator("#order-" + sale.id);
    assert.ok(await panel.getByText("Confirmed", { exact: true }).isDisabled());
    await panel.locator(".slipPanel summary").click();
    await panel
      .locator(".slipPanel [name=file]")
      .setInputFiles("public/iphone.webp");
    await submit(s, panel, "Attach payment slip");
    const url = await panel.getByText("Review bank slip").getAttribute("href");
    assert.equal((await s.request.get(root + url)).status(), 200);
    assert.equal(
      (await (await b.newPage()).request.get(root + url)).status(),
      403,
    );
    await submit(s, panel, "Confirmed");
    const paid = await db.sale.findUniqueOrThrow({ where: { id: sale.id } });
    assert.equal(paid.paid, true);
    assert.equal(paid.info.slipSource, "WhatsApp");
    assert.equal(paid.status, "Confirmed");
    console.log("WhatsApp slip, private review and confirmation passed");
    await visit(a, "/admin/staff");
    const edit = a.locator(".roleCard").filter({ hasText: role });
    await edit.locator("summary").click();
    for (const k of ["home", "new", "orders", "slips"])
      await edit.locator("[name=grant_" + k + "]").uncheck();
    await submit(a, edit, "Update role");
    await visit(s, "/pos");
    await s.getByRole("button", { name: "Sign In", exact: true }).waitFor();
    await login(s, "/admin/login", email, "testing12345");
    assert.ok(s.url().endsWith("/admin/inventory"));
    assert.equal((await s.request.get(root + url)).status(), 403);
    await visit(s, "/pos");
    assert.ok(s.url().endsWith("/admin/inventory"));
    console.log(
      "Role edit, session revocation, restricted staff login and loss of slip access passed",
    );
  } catch (e) {
    for (const p of [s, a])
      console.log(
        p.url(),
        (await p.locator(".error").allTextContents()).slice(0, 2),
      );
    throw e;
  } finally {
    await b.close();
    await db.$disconnect();
  }
})();
