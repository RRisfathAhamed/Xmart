import { db, hash } from "./db";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { request } from "node:https";
import { lookup } from "node:dns/promises";
import { control } from "./control";

async function key() {
  const path = "private/automation.key";
  try {
    await writeFile(path, randomBytes(32), { flag: "wx", mode: 0o600 });
  } catch (e: any) {
    if (e.code !== "EEXIST") throw e;
  }
  return readFile(path);
}
async function seal(token: string) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", await key(), iv);
  return Buffer.concat([
    iv,
    c.update(token),
    c.final(),
    c.getAuthTag(),
  ]).toString("base64");
}
async function open(value: string) {
  const b = Buffer.from(value, "base64"),
    d = createDecipheriv("aes-256-gcm", await key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(-16));
  return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString();
}
function endpoint(v: string) {
  const u = new URL(v);
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    u.hash ||
    u.search ||
    !u.hostname.includes(".")
  )
    throw Error(
      "Enter an HTTPS endpoint without credentials, port, query or fragment",
    );
  return u;
}
export async function exchange(
  url: string,
  token: string,
  id: string,
  payload?: any,
): Promise<any> {
  const u = endpoint(url);
  const { address } = await lookup(u.hostname, { family: 4 });
  if (
    /^(0|10|127|22[4-9]|2[3-5]\d)\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\.|^192\.(168|0)\.|^100\.(6[4-9]|[789]\d|1[01]\d|12[0-7])\.|^198\.1[89]\./.test(
      address,
    )
  )
    throw Error("Public provider address required");
  return new Promise((resolve, reject) => {
    const req = request(
      u,
      {
        agent: false,
        family: 4,
        lookup: (_, __, cb) => cb(null, address, 4),
        method: payload ? "POST" : "GET",
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: "Bearer " + token,
          "Idempotency-Key": id,
          "Content-Type": "application/json",
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (buf) => {
          raw += buf;
          if (raw.length > 2000000) req.destroy(Error("Response too large"));
        });
        res.on("error", reject);
        res.on("end", () => {
          try {
            if (res.statusCode! < 200 || res.statusCode! >= 300)
              throw Error("Provider rejected request");
            resolve(payload ? true : JSON.parse(raw));
          } catch (e) {
            reject(e);
          }
        });
      },
    );
    req.on("error", reject);
    req.end(payload ? JSON.stringify(payload) : undefined);
  });
}
export async function setup() {
  const entry = await db.recordEntry.findUnique({
    where: { id: "automation" },
  });
  return {
    mail: process.env.MARKETING_WEBHOOK || "",
    site: process.env.STORE_URL || "",
    time: "02:00",
    minutes: 30,
    template: "Order {invoice} is now {status}.",
    ...(entry?.data as any),
  };
}
export async function mailConfig() {
  const s = await setup();
  return {
    url: s.mail,
    site: s.site,
    token: s.mailSecret
      ? await open(s.mailSecret)
      : s.mail === process.env.MARKETING_WEBHOOK
        ? process.env.MARKETING_TOKEN
        : undefined,
    from: s.sender,
  };
}
export async function publicSetup() {
  const { mailSecret, bankSecret, ...fields } = await setup();
  return {
    ...fields,
    hasMail: Boolean(mailSecret || process.env.MARKETING_TOKEN),
    hasBank: !!bankSecret,
  };
}
export async function automationAction(kind: string, d: any, user: any) {
  if (user?.role !== "Admin" || user.profile?.disabled)
    throw Error("Administrator required");
  const actor = user.id;
  if (kind === "runJob") {
    if (!["bank", "backup", "mail"].includes(d.job))
      throw Error("Unknown task");
    return run(d.job, await setup(), user, true);
  }
  const old = await setup();
  const s: any = {
    actor,
    minutes: Number(d.minutes),
    time: d.time,
    template: String(d.template).trim(),
    sender: String(d.sender || "").trim(),
    start: old.orders && d.orders ? old.start : new Date().toISOString(),
  };
  for (const k of ["bank", "mail", "site"]) {
    s[k] = String(d[k] || "")
      .trim()
      .replace(/\/$/, "");
    if (s[k]) endpoint(s[k]);
  }
  for (const k of ["bank", "mail"]) {
    if (d[k + "Token"])
      s[k + "Secret"] = await seal(String(d[k + "Token"]).trim());
    else if (s[k] === old[k] && old[k + "Secret"] && !d[k + "Clear"])
      s[k + "Secret"] = old[k + "Secret"];
  }
  for (const k of ["orders", "feed", "daily", "campaigns"]) s[k] = !!d[k];
  if (
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time) ||
    ![5, 15, 30, 60, 180, 360].includes(s.minutes)
  )
    throw Error("Check the schedule");
  if (s.feed && (!s.bank || !s.bankSecret))
    throw Error("Configure the bank feed and token first");
  if (
    (s.orders || s.campaigns) &&
    (!s.mail ||
      !s.site ||
      !(
        s.mailSecret ||
        (s.mail === process.env.MARKETING_WEBHOOK &&
          process.env.MARKETING_TOKEN)
      ) ||
      !s.template)
  )
    throw Error("Configure email, site URL and token first");
  await db.$transaction([
    db.recordEntry.upsert({
      where: { id: "automation" },
      create: { id: "automation", actor, kind: "automation", data: s },
      update: { actor, data: s },
    }),
    db.recordEntry.create({
      data: {
        actor,
        kind: "audit",
        data: {
          kind: "Automation settings updated",
          daily: s.daily,
          orders: s.orders,
          feed: s.feed,
          campaigns: s.campaigns,
        },
      },
    }),
  ]);
  return {};
}
async function jobs(job: string, s: any, user: any) {
  if (job === "backup") return (await control("backup", {}, user)).message;
  if (job === "bank") {
    if (!s.bank || !s.bankSecret) throw Error("Configure a bank feed first");
    const data = await exchange(
      s.bank,
      await open(s.bankSecret),
      "feed-" + Date.now(),
    );
    if (!Array.isArray(data) || data.length > 500)
      throw Error("Expected up to 500 transactions");
    let matched = 0,
      exceptions = 0;
    for (const row of data) {
      const invoice = String(row?.invoice || "").trim(),
        reference = String(row?.reference || "").trim(),
        amount = String(row?.amount || "");
      const id =
        "bankException:" + hash(JSON.stringify([invoice, reference, amount]));
      const existing = await db.recordEntry.findUnique({
        where: { id: "reconciled:" + invoice },
      });
      const prev = existing?.data as any;
      if (
        prev &&
        prev.reference === reference &&
        Number(prev.amount) === Number(amount)
      )
        continue;
      try {
        if (
          !/^INV\w+$/.test(invoice) ||
          !/^[\d]+(\.\d{1,2})?$/.test(amount) ||
          Number(amount) <= 0 ||
          !reference ||
          (await db.recordEntry.findFirst({
            where: {
              kind: "reversedMatch",
              data: { path: ["invoice"], equals: invoice },
            },
          }))
        )
          throw Error();
        const sale = await db.sale.findUniqueOrThrow({
          where: { id: invoice },
        });
        if (
          !["Bank Transfer", "Card terminal", "PayHere"].includes(
            (sale.info as any).payment,
          )
        )
          throw Error();
        await control("reconcile", { invoice, reference, amount }, user);
        matched++;
      } catch {
        exceptions++;
        await db.recordEntry.upsert({
          where: { id },
          create: {
            id,
            actor: user.id,
            kind: "bankException",
            data: {
              invoice: invoice.slice(0, 64),
              reference: reference.slice(0, 150),
              amount: amount.slice(0, 24),
            },
          },
          update: {},
        });
      }
    }
    return (
      matched +
      " matched · " +
      exceptions +
      " flagged · " +
      (data.length - matched - exceptions) +
      " previously matched"
    );
  }
  let count = 0;
  if (s.orders) {
    const m = await mailConfig();
    if (!m.token || !m.url) throw Error("Email configuration missing");
    const events = await db.$queryRaw<
      any[]
    >`SELECT e.id,e.data,c.email FROM "RecordEntry" e JOIN "Sale" o ON o.id=e.data->>'id' JOIN "Customer" c ON c.id=o.buyer WHERE e.kind='audit' AND e.created>=${s.start}::text::timestamp AND e.data->>'status' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "RecordEntry" b WHERE b.id='sent:'||e.id) ORDER BY e.created,e.id LIMIT 20`;
    for (const e of events) {
      const { id, status } = e.data;
      const skip = ![
        "Placed",
        "Payment pending",
        "Picking",
        "Packed",
        "Confirmed",
        "Handed to courier",
        "Delivered",
        "Cancelled",
        "Card payment received",
      ].includes(status);
      if (!skip) {
        await exchange(m.url, m.token, "order-" + e.id, {
          from: m.from,
          to: e.email,
          subject: id + " · " + status,
          text:
            s.template
              .replaceAll("{invoice}", id)
              .replaceAll("{status}", status) +
            "\n" +
            m.site +
            "/account/orders",
        });
        count++;
      }
      await db.recordEntry.create({
        data: {
          id: "sent:" + e.id,
          kind: "emailReceipt",
          actor: user.id,
          data: { id, status, skip },
        },
      });
    }
  }
  if (s.campaigns) {
    const pending = await db.recordEntry.findFirst({
      where: { kind: { in: ["queuedEmail", "failedEmail"] } },
      orderBy: [{ kind: "desc" }, { created: "asc" }],
    });
    if (pending) {
      await control(
        "sendCampaign",
        { id: (pending.data as any).campaign, confirm: true },
        user,
      );
      return count + " order emails accepted · campaign batch processed";
    }
  }
  return count + " order emails accepted";
}
async function run(job: string, s: any, user: any, manual = false) {
  const now = Date.now(),
    local = new Date(now + 19800000).toISOString(),
    day = local.slice(0, 10);
  const id = "task:" + job;
  if (!manual && job === "backup" && local.slice(11, 16) < s.time) return;
  const lock = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${id}))`;
    const r = await tx.recordEntry.findUnique({ where: { id } }),
      last = r?.data as any;
    if (last?.busy && now - Number(r.created) < 900000) return false;
    if (
      !manual &&
      r &&
      (job === "backup" && last.success
        ? last.day === day
        : now - Number(r.created) <
          (job === "mail" ? 60000 : s.minutes * 60000))
    )
      return false;
    const data = { busy: true, day };
    await tx.recordEntry.upsert({
      where: { id },
      create: { id, actor: user.id, kind: "task", data },
      update: { created: new Date(), data },
    });
    return true;
  });
  if (!lock) {
    if (manual) throw Error("Task already running");
    return;
  }
  let message = "",
    success = true;
  try {
    message = await jobs(job, s, user);
  } catch {
    message = "Task failed. Check the provider, credentials or disk space.";
    success = false;
  }
  const data = { day, job, success, message, manual };
  await db.$transaction([
    db.recordEntry.update({
      where: { id },
      data: { data, created: new Date() },
    }),
    db.recordEntry.create({ data: { actor: user.id, kind: "taskLog", data } }),
  ]);
  if (!success) throw Error(message);
  return { message };
}
export async function pollTasks() {
  try {
    const s = await setup();
    if (!s.actor) return;
    const user = await db.customer.findUnique({
      where: { id: s.actor },
      select: { id: true, role: true, profile: true },
    });
    if (user?.role !== "Admin" || (user.profile as any).disabled) return;
    await Promise.allSettled([
      s.daily && run("backup", s, user),
      s.feed && run("bank", s, user),
      (s.orders || s.campaigns) && run("mail", s, user),
    ]);
  } catch {
    console.error("Automation scheduler unavailable");
  }
}
