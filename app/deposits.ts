import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { unlink } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { db, staff, trade } from "./db";
import { allowed } from "./access";
import { ensure, cents, policy, journal, salePosting } from "./books";
import { allocate } from "./settle";
const digits = (x: any) => String(x || "").replace(/\D/g, "");
const banks = async (tx: any) =>
  (await tx.recordEntry.findMany({ where: { kind: "bank" } })).map(
    (b: any) => b.data,
  );
const match = (list: any[], account: string) =>
  list.find((b) => digits(b.accountNumber) === account)?.bankName || "";
const invalid =
  "Please upload a valid bank slip with readable bank, account and payment details.";
let readers = 0;
export async function scan(f: File, file: any) {
  ensure(f?.size > 0 && f.size <= 5242880, "Choose a slip up to 5 MB.");
  ensure(readers < 2, "The slip reader is busy. Try again shortly.");
  readers++;
  let path = "";
  try {
    const digest = createHash("sha256")
      .update(Buffer.from(await f.arrayBuffer()))
      .digest("hex");
    const slip = await file(f);
    path = "private/" + slip.split("=")[1];
    const { stdout } = await promisify(execFile)(
      process.execPath,
      ["--max-old-space-size=384", "slip-reader.cjs", path],
      { timeout: 40000, windowsHide: true },
    );
    const t: string = JSON.parse(stdout.split("SCAN:").pop()!);
    const list = await banks(db);
    const account =
      list
        .map((b: any) => digits(b.accountNumber))
        .filter(Boolean)
        .find((n: string) =>
          new RegExp("(?<!\\d)" + n.split("").join("[\\s-]*") + "(?!\\d)").test(
            t,
          ),
        ) ||
      digits(
        t.match(
          /(?:beneficiary|receiver|recipient|account|a\/c|acct|to)\D{0,28}(\d(?:[ -]*\d){5,19})/i,
        )?.[1],
      );
    const amount =
      t
        .match(
          /(?:amount|LKR|Rs\.?|total)[^\d\n]{0,16}([\d,]+(?:\.\d{1,2})?)/i,
        )?.[1]
        .replaceAll(",", "") || "";
    const parts = t.match(
      /\b(\d{4}|\d{1,2})[-/. ](\d{1,2}|[a-z]{3,9})[-/. ](\d{4}|\d{1,2})\b/i,
    );
    let date = "";
    if (parts) {
      const [, a, m, b] = parts,
        month =
          Number(m) ||
          1 +
            "jan feb mar apr may jun jul aug sep oct nov dec"
              .split(" ")
              .indexOf(m.toLowerCase().slice(0, 3));
      if (month)
        date = [a.length === 4 ? a : b, month, a.length === 4 ? b : a]
          .map((v) => String(v).padStart(2, "0"))
          .join("-");
    }
    ensure(
      /\b(bank|banking|transfer|deposit|ceft|slips|transaction|remittance|boc)\b/i.test(
        t,
      ) &&
        (!/\b(invoice|subtotal|quotation)\b/i.test(t) ||
          /\b(beneficiary|transaction id|transaction ref|funds transfer|cash deposit)\b/i.test(
            t,
          )) &&
        (account ||
          /beneficiary|account|a\/c|reference|funds transfer|cash deposit/i.test(
            t,
          )) &&
        [account, amount, date].filter(Boolean).length >= 2,
      invalid,
    );
    return {
      slip,
      digest,
      raw: { amount, account, date },
      account,
      amount,
      date,
      bank: match(list, account),
    };
  } catch {
    if (path) await unlink(path).catch(() => {});
    throw Error(invalid);
  } finally {
    readers--;
  }
}
export async function snapshot(tx: any, buyer: number) {
  const saved = await tx.recordEntry.findUnique({
    where: { id: "wallet:" + buyer },
  });
  const credit = saved?.data?.credit || 0;
  const open = await tx.sale.findMany({
    where: {
      buyer,
      paid: false,
      status: "Payment pending",
      info: { path: ["payment"], equals: "Bank Transfer" },
    },
    orderBy: [{ created: "asc" }, { id: "asc" }],
    select: { id: true, total: true, info: true, agent: true },
  });
  const bills = open.map((o: any) => ({
    id: o.id,
    amount: cents(o.total),
    fresh: !!o.info.fresh,
    agent: o.agent,
  }));
  const due = bills.reduce((s: number, b: any) => s + b.amount, 0) - credit;
  return { credit, bills, due };
}
export async function allocatePayment(
  tx: any,
  buyer: number,
  actor: number,
  amount: number,
  ref: string,
  pick: string[] = [],
  sales = false,
) {
  const { credit, bills } = await snapshot(tx, buyer);
  const customer = await tx.customer.findUniqueOrThrow({
    where: { id: buyer },
  });
  const { wallet, cleared } = allocate(
    bills,
    credit,
    amount,
    trade(customer.role) ? 100000 : 10000,
    pick,
  );
  const bookkeeping = (await policy(tx)).enabled;
  let posted = 0;
  for (const id of cleared) {
    const o = await tx.sale.findUniqueOrThrow({ where: { id } });
    ensure(
      !sales || !o.agent || o.agent === actor,
      "Another salesperson owns a required order. Ask an admin to allocate.",
    );
    const sale = await tx.sale.update({
      where: { id, paid: false, status: "Payment pending" },
      data: {
        status: "Confirmed",
        paid: true,
        agent: o.agent || (actor === buyer ? null : actor),
        info: {
          ...o.info,
          settledBy: ref,
          shortfall: Math.max(0, -wallet) / 100,
        },
      },
    });
    await salePosting(tx, sale, actor, false);
    if (
      bookkeeping &&
      (await tx.recordEntry.findUnique({ where: { id: "enrolled:" + id } }))
    )
      posted += cents(o.total);
    await tx.recordEntry.createMany({
      data: [
        { actor, kind: "audit", data: { id, status: "Confirmed", ref } },
        {
          actor: buyer,
          kind: "notice",
          data: {
            id,
            text:
              id +
              " confirmed. " +
              (wallet < 0
                ? "Please settle the remaining balance."
                : "Payment applied."),
          },
        },
      ],
    });
  }
  const net = amount - posted;
  if (bookkeeping)
    await journal(
      tx,
      actor,
      "allocation:" + ref,
      ref,
      "Verified transfer and wallet allocation",
      {
        Bank: net,
        Receivables: Math.max(0, -wallet) - Math.max(0, -credit),
        Advances: posted - amount + Math.max(0, -credit) - Math.max(0, -wallet),
      },
      "Customer " + buyer,
    );
  const id = "wallet:" + buyer;
  await tx.recordEntry.upsert({
    where: { id },
    create: { id, kind: "wallet", actor: buyer, data: { credit: wallet } },
    update: { data: { credit: wallet } },
  });
  await tx.recordEntry.create({
    data: {
      id: "allocation:" + ref,
      kind: "allocation",
      actor,
      data: { buyer, ref, credit, amount, wallet, cleared },
    },
  });
  return { wallet, cleared };
}
export async function depositAction(
  kind: string,
  d: any,
  f: File,
  u: any,
  file: any,
) {
  const work = staff(u?.role),
    admin = u?.role === "Admin";
  ensure(
    u &&
      (!work || (allowed(u, "orders") && allowed(u, "slips"))) &&
      typeof d.id === "string",
    "Sign in with an authorized account.",
  );
  const where = {
    id: d.id,
    ...(work
      ? admin
        ? {}
        : { OR: [{ agent: null }, { agent: u.id }] }
      : { buyer: u.id }),
  };
  const o = await db.sale.findFirstOrThrow({ where });
  ensure(
    (o.info as any).payment === "Bank Transfer",
    "Select a bank transfer order.",
  );
  if (kind === "scanDeposit") {
    ensure(
      (!o.paid && o.status === "Payment pending") ||
        (o.paid &&
          (o.info as any).shortfall &&
          (await snapshot(db, o.buyer)).credit < 0),
      "Select an unpaid bank invoice.",
    );
    const data = await scan(f, file);
    const id = randomUUID();
    await db.recordEntry.create({
      data: {
        id,
        kind: "bankDraft",
        actor: o.buyer,
        data: { ...data, invoice: o.id, uploader: u.id },
      },
    });
    return { proof: id, ...data.raw };
  }
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Customer" WHERE id=${o.buyer} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Sale" WHERE buyer=${o.buyer} AND status='Payment pending' ORDER BY id FOR UPDATE`;
    const current = await tx.sale.findFirstOrThrow({ where });
    ensure(typeof d.proof === "string");
    const row = await tx.recordEntry.findUniqueOrThrow({
      where: { id: d.proof },
    });
    const r = row.data as any,
      initial = row.kind === "bankDraft";
    ensure(
      row.actor === current.buyer &&
        r.invoice === current.id &&
        (initial
          ? r.uploader === u.id && kind === "deposit"
          : row.kind === "bankProof" &&
            ["pending", "mismatch"].includes(r.status)),
      "This slip has already been processed.",
    );
    const verify = kind === "verifyDeposit",
      reject = kind === "rejectDeposit";
    ensure(!(verify || reject) || work, "Staff review required.");
    const account = digits(d.account),
      amount = reject ? 0 : cents(d.amount),
      date = String(d.date),
      bank = match(await banks(tx), account);
    ensure(
      reject ||
        (/^[0-9 -]{5,32}$/.test(d.account) &&
          account.length >= 5 &&
          amount > 0 &&
          amount <= 1e14 &&
          /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date) &&
          Date.parse(date) <= Date.now() + 19800000 &&
          new Date(date).toISOString().slice(0, 10) === date),
      "Check the account, amount and deposit date.",
    );
    if (initial) {
      ensure(
        current.status === "Payment pending" ||
          (current.paid &&
            (current.info as any).shortfall &&
            (await snapshot(tx, o.buyer)).credit < 0),
        "Select an unpaid invoice.",
      );
      await tx.recordEntry.create({
        data: {
          id: "digest:" + r.digest,
          actor: u.id,
          kind: "receiptDigest",
          data: { proof: row.id },
        },
      });
      if (!current.paid)
        await tx.sale.update({
          where: { id: o.id },
          data: {
            info: {
              ...(current.info as any),
              slip: r.slip,
              slipSource: work ? "Staff" : "Website",
            },
          },
        });
    }
    const status = reject
      ? "rejected"
      : verify
        ? "verified"
        : bank
          ? "pending"
          : "mismatch";
    let result: any = {};
    if (verify) {
      ensure(
        current.status !== "Cancelled",
        "Order cancelled. Review this transfer separately.",
      );
      ensure(
        bank && d.confirm === true,
        "Match the destination account and confirm the transfer in the bank first.",
      );
      ensure(
        !d.pick?.length || (admin && Array.isArray(d.pick)),
        "Only an admin can choose invoices.",
      );
      result = await allocatePayment(
        tx,
        o.buyer,
        u.id,
        amount,
        row.id,
        d.pick,
        !admin,
      );
    }
    if (
      verify &&
      !result.cleared.length &&
      result.wallet >= 0 &&
      current.status === "Payment pending"
    )
      await tx.recordEntry.create({
        data: {
          actor: o.buyer,
          kind: "notice",
          data: {
            id: o.id,
            text:
              "Deposit received for " +
              o.id +
              ". Please settle the remaining due before dispatch.",
          },
        },
      });
    if (!initial)
      ensure(
        (r.version || 0) === (d.version || 0),
        "Slip changed. Refresh and review the current details.",
      );
    const data = {
      ...r,
      version: (r.version || 0) + 1,
      ...(reject ? {} : { account, amount: amount / 100, date, bank }),
      status,
      ...result,
    };
    await tx.recordEntry.update({
      where: { id: row.id },
      data: { kind: "bankProof", data },
    });
    await tx.recordEntry.create({
      data: {
        kind: "audit",
        actor: u.id,
        data: {
          id: o.id,
          kind,
          proof: row.id,
          status,
          amount: data.amount,
          account: data.account,
          date: data.date,
        },
      },
    });
    return { status, ...result };
  });
}
