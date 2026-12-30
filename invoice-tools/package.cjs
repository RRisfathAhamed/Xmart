const fs = require("node:fs"),
  path = require("node:path"),
  ts = require("typescript");
const { webpack } = require("next/dist/compiled/webpack/webpack");
const dest = path.resolve("output/invoices");
fs.mkdirSync(dest, { recursive: true });
const read = (file) => fs.readFileSync(file, "utf8");
const asset = (file, mime) =>
  "data:" + mime + ";base64," + fs.readFileSync(file).toString("base64");
for (const [src, file] of [
  ["app/a5.tsx", "a5.js"],
  ["invoice-tools/offline.jsx", "offline.js"],
])
  fs.writeFileSync(
    path.join(dest, file),
    ts.transpileModule(read(src), {
      fileName: src,
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.ESNext,
      },
    }).outputText,
  );
webpack(
  {
    mode: "production",
    entry: path.join(dest, "offline.js"),
    output: { path: dest, filename: "client.js" },
    optimization: { minimize: false },
    performance: { hints: false },
  },
  (err, stats) => {
    if (err || stats.hasErrors())
      throw err || Error(stats.toString({ all: false, errors: true }));
    const css = read("app/a5.css").replace(
      "/xmart-watermark.webp",
      asset("public/xmart-watermark.webp", "image/webp"),
    );
    const fonts = [400, 500, 600, 700]
      .map(
        (w) =>
          "@font-face{font-family:Poppins;font-weight:" +
          w +
          ";src:url(" +
          asset(
            "node_modules/@fontsource/poppins/files/poppins-latin-" +
              w +
              "-normal.woff2",
            "font/woff2",
          ) +
          ") format('woff2')}",
      )
      .join("");
    const original = JSON.parse(read("invoice-tools/data.json"));
    const multi = {
      ...original,
      lines: [...original.lines, ...original.lines.slice(0, 8)],
    };
    multi.lines[16] = { ...multi.lines[16], details: "RONEENY BRAND" };
    for (const [name, data] of [
      ["XMART-A5", original],
      ["XMART-Multipage", multi],
    ])
      fs.writeFileSync(
        path.join(dest, name + ".html"),
        `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>XMART</title>
<script>
// Edit the invoice here. Add amountPaid at the top level to show the balance.
window.invoiceData = ${JSON.stringify(data, null, 2).replaceAll("<", "\\u003c")}
</script>
<style>
body{margin:0} main{margin:auto} button{display:block;margin:18px auto;background:#17191b;color:white;border:0;padding:12px 22px;border-radius:10px;cursor:pointer;font:600 14px Poppins}button:disabled{opacity:.45}
@page{size:A5 portrait;margin:6mm 2.9mm 4mm}
@media print{button{display:none}}
${fonts}
${css}
</style><body><button type=button disabled>Print / Save PDF</button><img id="logo" hidden alt="" src="${asset("public/xmart-light.webp", "image/webp")}"><main id="bill" class="invoice"></main>
<script>${read(path.join(dest, "client.js")).replaceAll("</script", "<\\/script")}</script>
<!-- ${read("node_modules/@fontsource/poppins/LICENSE")} -->
</body></html>`,
      );
  },
);
