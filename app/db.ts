import { PrismaClient } from "@prisma/client";
import { cookies } from "next/headers";
import { createHash, randomBytes, scryptSync } from "crypto";
const scope = globalThis as any;
export const db: PrismaClient = (scope.xmart ??= new PrismaClient());
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export function password(s: string, salt = randomBytes(16).toString("hex")) {
  if (s.length < 10 || s.length > 200) throw Error("Use 10–200 characters");
  return salt + ":" + scryptSync(s, salt, 64).toString("hex");
}
export async function resolveStaff<T extends { role: string; profile: any }>(
  account: T,
): Promise<T> {
  const roleId = account.profile?.roleId;
  if (account.role !== "Sales" || !roleId) return account;
  const entry = await db.recordEntry.findFirst({
    where: { kind: "deskRole", id: roleId },
  });
  const role = entry?.data as any;
  return {
    ...account,
    profile: {
      ...account.profile,
      permissions: role?.permissions ?? [],
      roleName: role?.name,
      disabled: !entry || !!account.profile.disabled,
    },
  };
}
export async function session() {
  const id = hash((await cookies()).get("xmart")?.value || "");
  const current = (
    await db.session.findFirst({
      where: { id, expires: { gt: new Date() } },
      include: { customer: true },
    })
  )?.customer;
  if (!current) return;
  const user = await resolveStaff(current);
  return (user.profile as any)?.disabled ? undefined : user;
}
export const defaults = {
  name: "Xmart",
  phone: "+94 11 1234 567",
  email: "info@xmart.lk",
  address: "Colombo 11, Sri Lanka",
  accent: "#ff5200",
  threshold: 10,
  earnEvery: 0,
  pointValue: 0,
  redeemLimit: 100,
  extendedDeduction: 30,
  defaultWarranty: 7,
  packing: 200,
  couriers: "Domex,Prompt Xpress,Koombiyo,Fardar Express,Standard,Express",
  delivery: 400,
  upgrade: 1000000,
  title: "The Latest Smartphones in Colombo",
  theme: "Light",
  invoiceSize: "A5",
  deliveryMethods: "Pickup, Courier, PickMe",
  posPayments: "Cash, COD, Card terminal, Split, Bank Transfer, Credit",
  cashNote: "Pay in cash when collecting your order.",
  codNote: "Pay in cash when your order arrives.",
  onlinePayments: "Cash, COD, Bank Transfer, PayHere, Credit",
  synonyms:
    "display,lcd,screen,oled; headphones,audio; wearables,smartwatches; tempered,protectors",
  googleReview: "https://share.google/EOxJTwVgFr447ZGLX",
  seoDescription:
    "Shop smartphones and mobile accessories with delivery across Sri Lanka.",
};
export async function settings() {
  const config = {
    ...defaults,
    ...((await db.recordEntry.findUnique({ where: { id: "settings" } }))
      ?.data as object),
  };
  if (config.couriers === "Standard,Express")
    config.couriers = defaults.couriers;
  return config;
}
export const staff = (role?: string) => role === "Admin" || role === "Sales";
export const trade = (role?: string) =>
  role === "Wholesale" || role === "Dealer";
export const clean = (value: any) => JSON.parse(JSON.stringify(value));
