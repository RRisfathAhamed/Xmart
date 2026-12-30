import { createHash } from "node:crypto";
const md5 = (value: string) =>
  createHash("md5").update(value).digest("hex").toUpperCase();
export const merchant = process.env.PAYHERE_ID,
  base = process.env.STORE_URL;
export const configured = !!(
  merchant &&
  process.env.PAYHERE_SECRET &&
  base?.startsWith("https://")
);
export const signature = (id: string, amount: string, status = "") =>
  md5(
    merchant + id + amount + "LKR" + status + md5(process.env.PAYHERE_SECRET!),
  );
export function checkout(id: string, total: number, user: any, d: any) {
  const amount = total.toFixed(2),
    [first_name, ...last] = d.name.trim().split(/\s+/);
  return {
    url:
      process.env.PAYHERE_LIVE === "true"
        ? "https://www.payhere.lk/pay/checkout"
        : "https://sandbox.payhere.lk/pay/checkout",
    fields: {
      merchant_id: merchant,
      return_url: base + "/invoice/" + id + "?success=1",
      cancel_url: base + "/account/orders",
      notify_url: base + "/payhere",
      order_id: id,
      items: "Xmart " + id,
      currency: "LKR",
      amount,
      first_name,
      last_name: last.join(" ") || first_name,
      email: user.email,
      phone: d.phone,
      address: d.address || user.profile.address,
      city: user.profile.city,
      country: "Sri Lanka",
      hash: signature(id, amount),
    },
  };
}
