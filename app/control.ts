import { exchange, mailConfig } from "./automation";
import { db, hash, settings } from "./db";
import { allowed } from "./access";
import { districts } from "./commerce";
import { courierList } from "./directory";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const access = {
  taxRule: "taxes",
  zone: "zones",
  reconcile: "reconciliation",
  unmatch: "reconciliation",
  campaign: "campaigns",
  sendCampaign: "campaigns",
  backup: "adminOnly",
  verifyBackup: "adminOnly",
};
export const isControl = (kind: string) => Object.hasOwn(access, kind);
function guard(condition: any, text: string): asserts condition {
  if (!condition) throw Error(text);
}
const text = (v: any) => String(v ?? "").trim();
const schema = () =>
  new URL(process.env.DATABASE_URL!).searchParams.get("schema") || "public";
export async function backups() {
  const dir = path.join(process.cwd(), "private", "backups", schema());
  const rows = [];
  for (const key of (await readdir(dir).catch(() => []))
    .filter((x) => /^\d{13}-[a-f0-9]{10}$/.test(x))
    .sort()
    .reverse()) {
    try {
      const manifest = JSON.parse(
        await readFile(path.join(dir, key, "manifest.json"), "utf8"),
      );
      const files: any[] = Object.values(manifest.files);
      rows.push({
        key,
        size: files.reduce((a, b) => a + b.size, 0),
        uploads: files.length - 1,
      });
    } catch {
      rows.push({ key, size: 0, uploads: 0 });
    }
  }
  return rows;
}
export async function mailReady() {
  const m = await mailConfig();
  return !!(m.url && m.site && m.token);
}
export async function audience() {
  const [subs, blocked, buyers, carts] = await Promise.all([
    db.recordEntry.findMany({ where: { kind: "subscriber" } }),
    db.recordEntry.findMany({ where: { kind: "unsubscribe" } }),
    db.customer.findMany({
      where: { role: { in: ["Retail", "Wholesale", "Dealer"] } },
      select: { id: true, email: true, role: true, profile: true },
    }),
    db.recordEntry.findMany({
      where: {
        kind: "openCart",
        created: {
          lt: new Date(Date.now() - 24 * 3600000),
          gte: new Date(Date.now() - 30 * 86400000),
        },
      },
    }),
  ]);
  const profiles = new Map(buyers.map((x) => [x.email, x]));
  const excluded = new Set(blocked.map((x) => x.id));
  const stored = new Set(carts.map((x) => x.actor));
  return [
    ...new Set(subs.map((x) => text((x.data as any).email).toLowerCase())),
  ]
    .filter(
      (x) =>
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x) &&
        !excluded.has("unsubscribe:" + hash(x)) &&
        !(profiles.get(x)?.profile as any)?.disabled,
    )
    .map((email) => ({
      email,
      segment: profiles.get(email)?.role || "Guest",
      cart: stored.has(profiles.get(email)?.id || -1),
    }));
}
export async function control(kind: string, d: any, user: any) {
  guard(
    isControl(kind) && allowed(user, access[kind as keyof typeof access]),
    "Permission denied",
  );
  const actor = user.id;
  let id = text(d.id),
    message = "Saved";
  const log = async (tx: any, ref: string) =>
    tx.recordEntry.create({
      data: { actor, kind: "audit", data: { kind, id: ref } },
    });
  if (kind === "backup" || kind === "verifyBackup") {
    guard(
      kind === "backup" || /^\d{13}-[a-f0-9]{10}$/.test(id),
      "Invalid backup identifier",
    );
    try {
      const { stdout } = await promisify(execFile)(
        process.execPath,
        ["backup.cjs", kind === "backup" ? "create" : "verify", id],
        { timeout: 650000, windowsHide: true },
      );
      const result = JSON.parse(stdout);
      id = result.key;
      await db.recordEntry.create({
        data: { actor, kind: "verified", data: { key: id } },
      });
      message =
        kind === "backup"
          ? "Backup created and verified"
          : "Integrity check passed";
    } catch {
      throw Error(
        "Backup check failed. Inspect local disk space, database tools and archive integrity.",
      );
    }
  } else if (kind === "taxRule" || kind === "zone") {
    const rate = Number(d.rate);
    guard(
      text(d.rate) &&
        Number.isFinite(rate) &&
        rate >= 0 &&
        rate <= (kind === "taxRule" ? 100 : 1000000) &&
        Math.abs(rate * 100 - Math.round(rate * 100)) < 0.000001,
      "Enter a valid rate with at most two decimal places",
    );
    const name = text(d.name),
      service = text(d.service),
      district = text(d.district);
    const active = !!d.active;
    if (kind === "taxRule")
      guard(name.length > 0 && name.length <= 60, "Enter a tax class");
    else
      guard(
        districts.includes(district) &&
          ((id && !active) ||
            service === "PickMe" ||
            (await courierList(await settings())).some(
              (s) => s.name === service,
            )),
        "Choose a district and service",
      );
    const data =
      kind === "taxRule"
        ? { name, rate, active, inclusive: d.mode === "Included" }
        : { district, service, rate, active };
    const key =
      kind +
      ":" +
      hash(kind === "taxRule" ? name.toLowerCase() : district + "|" + service);
    guard(
      !id || id === key,
      "Create a separate rate for a different class or district",
    );
    if (id)
      await db.recordEntry.update({
        where: { id, kind },
        data: { actor, data, created: new Date() },
      });
    else await db.recordEntry.create({ data: { actor, id: key, kind, data } });
    id = key;
  } else if (kind === "reconcile" || kind === "unmatch") {
    const invoice = text(d.invoice),
      ref = text(d.reference);
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Sale" WHERE id=${invoice} FOR UPDATE`;
      const sale = await tx.sale.findUniqueOrThrow({ where: { id: invoice } });
      const info = sale.info as any;
      const key = "reconciled:" + invoice;
      if (kind === "unmatch") {
        guard(text(d.reason).length >= 4, "Provide a correction reason");
        const existing = await tx.recordEntry.delete({
          where: { id: key, kind: "reconciled" },
        });
        await tx.recordEntry.delete({
          where: {
            id:
              "statement:" +
              hash(text((existing.data as any).reference).toUpperCase()),
          },
        });
        await tx.recordEntry.create({
          data: {
            kind: "reversedMatch",
            actor,
            data: { ...(existing.data as any), reason: text(d.reason) },
          },
        });
      } else {
        guard(
          sale.paid && sale.status !== "Cancelled",
          "Only recorded payments on active orders can be matched",
        );
        guard(
          ref.length > 1 &&
            ref.length < 150 &&
            /^\d+(\.\d{1,2})?$/.test(text(d.amount)) &&
            sale.total.equals(text(d.amount)),
          "Use a unique reference and the exact paid amount",
        );
        const callback = await tx.recordEntry.findFirst({
          where: {
            kind: "audit",
            AND: [
              { data: { path: ["id"], equals: invoice } },
              { data: { path: ["status"], equals: "Card payment received" } },
            ],
          },
        });
        const expected = (callback?.data as any)?.reference || info.reference;
        guard(
          !expected || ref.toUpperCase() === text(expected).toUpperCase(),
          "Reference does not match the recorded transaction",
        );
        const data = {
          invoice,
          reference: ref,
          method: info.payment,
          amount: sale.total.toFixed(2),
        };
        await tx.recordEntry.createMany({
          data: [
            { actor, kind: "reconciled", id: key, data },
            {
              actor,
              kind: "statementRef",
              id: "statement:" + hash(ref.toUpperCase()),
              data,
            },
          ],
        });
      }
      await log(tx, invoice);
    });
    return { message: "Reconciliation updated" };
  } else if (kind === "campaign") {
    const subject = text(d.subject),
      body = text(d.body),
      segment = text(d.segment);
    guard(
      subject &&
        subject.length <= 120 &&
        body &&
        body.length <= 6000 &&
        [
          "All",
          "Retail",
          "Wholesale",
          "Dealer",
          "Guest",
          "Abandoned carts",
        ].includes(segment),
      "Complete the campaign subject, audience and message",
    );
    const data = { subject, body, segment };
    if (id) {
      const changed = await db.recordEntry.updateMany({
        where: { id, kind: "campaign" },
        data: { data, actor },
      });
      guard(changed.count, "This draft has already been queued");
    } else
      id = (await db.recordEntry.create({ data: { actor, kind, data } })).id;
  } else {
    guard(
      (await mailReady()) && d.confirm === true,
      "Configure a dedicated marketing webhook and confirm sending first",
    );
    const campaign = await db.recordEntry.findFirstOrThrow({
      where: { id, kind: { in: ["campaign", "queuedCampaign"] } },
    });
    const draft = campaign.data as any;
    if (campaign.kind === "campaign") {
      const list = (await audience()).filter(
        (x) =>
          draft.segment === "All" ||
          draft.segment === x.segment ||
          (draft.segment === "Abandoned carts" && x.cart),
      );
      guard(list.length, "No subscribed recipients for this audience");
      await db.$transaction(async (tx) => {
        const result = await tx.recordEntry.updateMany({
          where: { id, kind: "campaign", data: { equals: campaign.data! } },
          data: { kind: "queuedCampaign" },
        });
        guard(result.count, "Campaign updated. Refresh before sending.");
        await tx.recordEntry.createMany({
          data: list.map(({ email }) => ({
            id: "out:" + hash(id + email),
            kind: "queuedEmail",
            actor,
            data: { campaign: id, email, token: randomUUID() },
          })),
        });
      });
    }
    const consent = new Set(
      (await audience())
        .filter(
          (x) =>
            draft.segment === "All" ||
            draft.segment === x.segment ||
            (draft.segment === "Abandoned carts" && x.cart),
        )
        .map((x) => x.email),
    );
    const batch = await db.recordEntry.findMany({
      where: {
        kind: { in: ["queuedEmail", "failedEmail"] },
        data: { path: ["campaign"], equals: id },
      },
      orderBy: { kind: "desc" },
      take: 10,
    });
    for (const row of batch) {
      const claimed = await db.recordEntry.updateMany({
        where: { id: row.id, kind: row.kind },
        data: { kind: "sendingEmail", created: new Date() },
      });
      if (!claimed.count) continue;
      const { email, token } = row.data as any;
      let status = "failedEmail";
      try {
        if (
          !consent.has(email) ||
          (await db.recordEntry.findUnique({
            where: { id: "unsubscribe:" + hash(email) },
          }))
        )
          status = "skippedEmail";
        else {
          const m = await mailConfig();
          await exchange(m.url, m.token, row.id, {
            to: email,
            from: m.from,
            subject: draft.subject,
            text:
              draft.body +
              "\n\nUnsubscribe: " +
              m.site +
              "/unsubscribe?token=" +
              token,
          });
          status = "acceptedEmail";
        }
      } catch {}
      await db.recordEntry.update({
        where: { id: row.id },
        data: { kind: status },
      });
    }
    message = "Batch processed. Review accepted and failed counts.";
  }
  await log(db, id);
  return { message };
}
