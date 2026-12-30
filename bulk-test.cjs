const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  Excel = require("exceljs");
if (!process.env.DATABASE_URL.endsWith("?schema=qa"))
  throw Error("QA required");
const db = new (require("@prisma/client").PrismaClient)();
(async () => {
  const b = await chromium.launch({
    executablePath:
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
  });
  const p = await b.newPage(),
    root = "http://127.0.0.1:3022";
  p.setDefaultTimeout(15000);
  try {
    await p.goto(root + "/admin/login");
    await p.waitForTimeout(500);
    await p.locator("input[name=email]").first().fill("admin@xmart.local");
    await p
      .locator("input[name=password]")
      .first()
      .fill(process.env.ADMIN_PASSWORD);
    await p.locator("form button.solid").click();
    await p.waitForURL("**/admin");
    const prefix = "XLQA" + Date.now(),
      ids = [prefix + "A", prefix + "B"];
    for (const mode of ["new", "stock"]) {
      await p.goto(root + "/admin/bulk");
      await p.waitForTimeout(400);
      await p.locator("select").first().selectOption(mode);
      const [dl] = await Promise.all([
        p.waitForEvent("download"),
        p.getByText("Download template").click(),
      ]);
      const book = new Excel.Workbook();
      await book.xlsx.readFile(await dl.path());
      const sheet = book.worksheets[0];
      const cols = sheet.getRow(1).values;
      if (mode === "new") {
        for (const id of [...ids, ids[0]])
          sheet.addRow([
            id,
            id,
            "QA " + id,
            "QA",
            "Apple",
            1200,
            1000,
            600,
            520,
            "QA model",
            7,
          ]);
      } else {
        let seen = 0;
        sheet.eachRow((row) => {
          if (ids.includes(row.getCell(cols.indexOf("id")).text)) {
            seen++;
            row.getCell(cols.indexOf("qty")).value = 4;
          }
        });
        assert.equal(seen, 2);
        sheet.addRow(["UNKNOWN" + prefix]);
        sheet.lastRow.getCell(cols.indexOf("qty")).value = 3;
      }
      const path = "output/playwright/QA-" + mode + ".xlsx";
      await book.xlsx.writeFile(path);
      await p.locator("input[type=file]").setInputFiles(path);
      await p.getByText("2 ready · 1 errors").waitFor();
      const [errors] = await Promise.all([
        p.waitForEvent("download"),
        p.getByText("Excel", { exact: true }).first().click(),
      ]);
      const errBook = new Excel.Workbook();
      await errBook.xlsx.readFile(await errors.path());
      assert.equal(errBook.worksheets[0].rowCount, 2);
      await p.getByText("Import valid rows").click();
      await p.getByText("2 imported · 1 errors").waitFor();
      const products = await db.product.findMany({
        where: { id: { in: ids } },
      });
      assert.equal(products.length, 2);
      const stock = await db.stock.findMany({
        where: { product: { in: ids } },
      });
      assert.equal(
        stock.reduce((s, row) => s + row.qty, 0),
        mode === "new" ? 0 : 8,
      );
      console.log(
        mode,
        "template, two valid records, error export and stock verified",
      );
      await p.reload();
      await p.waitForTimeout(350);
      await p.locator("select").first().selectOption(mode);
      await p.locator("input[type=file]").setInputFiles(path);
      await p.getByText("This batch has already been imported.").waitFor();
      console.log(mode, "repeat blocked");
    }
  } catch (e) {
    console.log((await p.locator("body").innerText()).slice(-550));
    throw e;
  } finally {
    await b.close();
    await db.$disconnect();
  }
})();
