const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { PrismaClient } = require("@prisma/client");
if (!process.env.DATABASE_URL.endsWith("?schema=qa"))
  throw Error("QA schema required");
const db = new PrismaClient();
(async () => {
  const browser = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 860 } });
    p.setDefaultTimeout(8500);
    const visit = async (path) => {
      let r = await p.goto("http://127.0.0.1:3018" + path);
      assert.equal(r.status(), 200);
      await p.waitForTimeout(320);
    };
    const submit = async (name) => {
      await Promise.all([
        p.waitForEvent("load"),
        p.getByRole("button", { name, exact: true }).click(),
      ]);
      await p.waitForTimeout(220);
    };
    const u = await db.customer.findFirstOrThrow({
      where: {
        email: { endsWith: "@example.test", startsWith: "qa0" },
        role: "Wholesale",
      },
      orderBy: { id: "desc" },
    });
    await visit("/login");
    await p.fill("input[name=email]", "" + u.email);
    await p.fill("input[name=password]", "testing12345");
    await submit("Sign In");
    await visit("/account/edit");
    await p.fill("input[name=name]", u.name + " Edited");
    await submit("Save changes");
    await p
      .locator(".panels")
      .getByText(u.name + " Edited", { exact: true })
      .first()
      .waitFor();
    await visit("/account/addresses");
    await p.fill('[aria-label="New delivery address"]', "Test Lane " + u.name);
    await p.getByText("Add address", { exact: true }).click();
    await p.waitForTimeout(500);
    await p.getByText("Set default", { exact: true }).last().click();
    await p.waitForTimeout(400);
    await visit("/account/payments");
    await p.selectOption("select[name=payment]", "COD");
    await p.getByText("Save payment preference", { exact: true }).click();
    await p.getByText("Payment preference updated").waitFor();
    await db.recordEntry.create({
      data: {
        kind: "notice",
        actor: u.id,
        data: { text: "QA order status update", href: "/account/orders" },
      },
    });
    await visit("/account/notifications");

    await p.getByText("Mark read", { exact: true }).first().click();
    await p
      .locator(".notice")
      .getByText("Read", { exact: true })
      .first()
      .waitFor();
    await p.reload();
    await p
      .locator(".notice")
      .getByText("Read", { exact: true })
      .first()
      .waitFor();
    const updated = await db.customer.findUniqueOrThrow({
      where: { id: u.id },
    });
    assert.ok(updated.profile.read.length > (u.profile.read || []).length);
    assert.match(await p.locator("main").innerText(), /\bRead\b/);
    await visit("/account/wholesale");
    await p.locator("input[type=number]:enabled").first().fill("2");
    await p.getByText("Add selected to cart").click();
    await p.waitForURL("**/cart");
    await p.locator(".cartline").first().waitFor();
    const profile = (
      await db.customer.findUniqueOrThrow({ where: { id: u.id } })
    ).profile;
    assert.equal(profile.payment, "COD");
    assert.equal(profile.address, "Test Lane " + u.name);
    await visit("/admin");
    assert.ok(p.url().endsWith("/admin/login"));
    console.log(
      "Wholesale login, profile, addresses, preference, notifications, bulk order and admin restriction passed",
    );
  } finally {
    await browser.close();
    await db.$disconnect();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
