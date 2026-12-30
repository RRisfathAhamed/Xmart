import { randomInt, randomBytes } from "node:crypto";
import { db, hash } from "./db";
export async function sendCode(user: any, purpose: string) {
  const destination = purpose === "mobile" ? user.phone : user.email;
  const url =
    purpose === "mobile" ? process.env.SMS_WEBHOOK : process.env.EMAIL_WEBHOOK;
  if (!url?.startsWith("https://"))
    throw Error("Verification service is unavailable. Contact support.");
  const kind = "challenge:" + purpose,
    id = kind + ":" + user.id;
  if (
    (await db.recordEntry.count({
      where: {
        actor: user.id,
        kind: "sent",
        created: { gt: new Date(Date.now() - 600000) },
      },
    })) >= 5
  )
    throw Error("Please wait ten minutes before requesting another code.");
  const code = String(randomInt(100000, 1000000)),
    salt = randomBytes(16).toString("hex");
  const data = { digest: hash(salt + code), salt, destination, attempts: 0 };
  await db.recordEntry.create({
    data: { kind: "sent", actor: user.id, data: { purpose } },
  });
  await db.recordEntry.upsert({
    where: { id },
    create: { kind, id, actor: user.id, data },
    update: { created: new Date(), data },
  });
  const result = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + (process.env.VERIFICATION_TOKEN || ""),
    },
    body: JSON.stringify({ destination, purpose, code, expiresInMinutes: 10 }),
    signal: AbortSignal.timeout(8000),
  });
  if (!result.ok) throw Error("Code delivery failed. Please try again later.");
}
export async function verifyCode(user: any, purpose: string, code: string) {
  const id = "challenge:" + purpose + ":" + user.id;
  const valid = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "RecordEntry" WHERE id=${id} FOR UPDATE`;
    const row = await tx.recordEntry.findUnique({ where: { id } });
    if (!row || Date.now() - row.created.getTime() > 600000) return false;
    const data = row.data as any;
    if (
      data.destination !== (purpose === "mobile" ? user.phone : user.email) ||
      data.attempts >= 5
    )
      return false;
    if (hash(data.salt + code) !== data.digest) {
      await tx.recordEntry.update({
        where: { id },
        data: { data: { ...data, attempts: data.attempts + 1 } },
      });
      return false;
    }
    await tx.recordEntry.delete({ where: { id } });
    return true;
  });
  if (!valid) throw Error("Invalid or expired verification code.");
}
