// Serve just the three QA samples on loopback, never the sales database.
const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
const files = new Map([
  ["/a5.pdf", "XMART-A5-17.pdf"],
  ["/80mm.pdf", "XMART-80mm-17.pdf"],
  ["/courier.pdf", "XMART-Courier.pdf"],
]);
http
  .createServer((req, res) => {
    const name = files.get(req.url);
    if (!name || !["HEAD", "GET"].includes(req.method)) {
      res.writeHead(404);
      res.end();
      return;
    }
    fs.readFile(
      path.join(__dirname, "output", "invoices", name),
      (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.writeHead(200, {
          "Content-Type": "application/pdf",
          "Content-Length": data.length,
          "Content-Disposition": 'inline; filename="' + name + '"',
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        });
        res.end(data);
      },
    );
  })
  .listen(3021, "127.0.0.1");
