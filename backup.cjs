// Local PostgreSQL snapshots. Recovery always creates an isolated database.
const { execFile } = require("node:child_process"),
  run = require("node:util").promisify(execFile);
const fs = require("node:fs/promises"),
  { createReadStream } = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const url = new URL(process.env.DATABASE_URL),
  schema = url.searchParams.get("schema") || "public";
if (
  !/^[a-z_][a-z0-9_]*$/.test(schema) ||
  !["localhost", "127.0.0.1"].includes(url.hostname)
)
  throw Error("Local PostgreSQL only");
const bin =
  process.env.PG_BIN ||
  (process.platform === "win32" ? "C:/Program Files/PostgreSQL/17/bin" : "");
const base = path.resolve("private", "backups", schema);
const env = {
  ...process.env,
  PGHOST: url.hostname,
  PGPORT: url.port || "5432",
  PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
  PGUSER: decodeURIComponent(url.username),
  PGPASSWORD: decodeURIComponent(url.password),
};
const pg = (name, args) =>
  run(
    path.join(bin, name + (process.platform === "win32" ? ".exe" : "")),
    ["--no-password", ...args],
    { env, windowsHide: true, timeout: 600000, maxBuffer: 32 * 1024 * 1024 },
  );
const pattern = /^(public|private)-[a-f0-9]{32}\.(webp|pdf)$/;
async function digest(file) {
  const h = crypto.createHash("sha256");
  for await (const chunk of createReadStream(file)) h.update(chunk);
  return { size: (await fs.stat(file)).size, hash: h.digest("hex") };
}
async function task(mode, key) {
  await fs.mkdir(base, { recursive: true, mode: 0o700 });
  if (mode === "create")
    key = Date.now() + "-" + crypto.randomBytes(5).toString("hex");
  if (!/^\d{13}-[a-f0-9]{10}$/.test(key)) throw Error("Invalid backup");
  const dir = path.join(base, key),
    archive = path.join(dir, "database.dump"),
    manifest = path.join(dir, "manifest.json");
  if (mode === "create") {
    await fs.mkdir(dir, { mode: 0o700 });
    await pg("pg_dump", [
      "-Fc",
      "--no-owner",
      "--schema=" + schema,
      "--file=" + archive,
      env.PGDATABASE,
    ]);
    const files = { "database.dump": await digest(archive) };
    for (const name of await fs.readdir("private", { withFileTypes: true })) {
      if (!name.isFile() || !pattern.test(name.name)) continue;
      const destination = path.join(dir, name.name);
      await fs.copyFile(path.join("private", name.name), destination);
      files[name.name] = await digest(destination);
    }
    await fs.writeFile(manifest, JSON.stringify({ schema, files }), {
      mode: 0o600,
    });
  }
  const { schema: original, files } = JSON.parse(
    await fs.readFile(manifest, "utf8"),
  );
  if (original !== schema || !files["database.dump"])
    throw Error("Invalid manifest");
  let size = 0;
  for (const [name, expected] of Object.entries(files)) {
    if (name !== "database.dump" && !pattern.test(name))
      throw Error("Unknown file");
    const file = path.join(dir, name);
    if (!(await fs.lstat(file)).isFile()) throw Error("Missing file");
    const actual = await digest(file);
    if (expected.hash !== actual.hash || expected.size !== actual.size)
      throw Error("Checksum mismatch");
    size += actual.size;
  }
  await pg("pg_restore", ["--list", archive]);
  let recovered = "";
  if (mode === "restore") {
    recovered = "xmart_recovery_" + Date.now();
    await pg("createdb", ["--template=template0", recovered]);
    await pg("pg_restore", [
      "--single-transaction",
      "--no-owner",
      "--no-privileges",
      "--dbname=" + recovered,
      archive,
    ]);
    await pg("psql", [
      "-X",
      "-d",
      recovered,
      "-v",
      "ON_ERROR_STOP=1",
      "-c",
      'SELECT count(*) FROM "' +
        schema +
        '"."Product"; SELECT count(*) FROM "' +
        schema +
        '"."Sale";',
    ]);
  }
  return {
    key,
    schema,
    size,
    uploads: Object.keys(files).length - 1,
    recovered,
  };
}
task(process.argv[2], process.argv[3])
  .then((r) => console.log(JSON.stringify(r)))
  .catch((e) => {
    console.error(e.message.split("\n").slice(-3).join(" "));
    process.exitCode = 1;
  });
