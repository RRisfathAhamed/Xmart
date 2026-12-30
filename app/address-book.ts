import { districts } from "./commerce";

export type DeliveryAddress = {
  address: string;
  city: string;
  district: string;
  postal: string;
};
export const blankAddress = { address: "", city: "", district: "", postal: "" };
export function fullAddress(a: DeliveryAddress) {
  return [a.address, a.city, a.district, a.postal]
    .filter((s, i, all) => s && all.indexOf(s) === i)
    .join(", ");
}
export function deliveryAddresses(profile: any): DeliveryAddress[] {
  const rows: DeliveryAddress[] = [];
  if (profile.address)
    rows.push({
      address: profile.address,
      city: profile.city || "",
      district: profile.district || "",
      postal: profile.postal || "",
    });
  // Older accounts store additional addresses as free text.
  for (const [i, address] of (Array.isArray(profile.addresses)
    ? profile.addresses
    : []
  ).entries()) {
    if (typeof address !== "string" || !address.trim()) continue;
    const saved = profile.deliveryDetails?.[i];
    rows.push(
      saved && fullAddress(saved) === address
        ? saved
        : { ...blankAddress, address },
    );
  }
  return rows;
}
export function validateBook(rows: DeliveryAddress[]) {
  if (!Array.isArray(rows)) return "Invalid address list.";
  const seen = new Set<string>();
  for (const row of rows) {
    if (
      !row ||
      [row.address, row.city, row.district, row.postal].some(
        (v) => typeof v !== "string",
      ) ||
      !row.address.trim()
    )
      return "Enter a delivery address.";
    if (row.district && !districts.includes(row.district))
      return "Select a valid district.";
    if (row.postal && !/^\d{5}$/.test(row.postal))
      return "Enter a five-digit postal code.";
    const key = fullAddress(row)
      .replace(/[\s,]+/g, " ")
      .trim()
      .toLowerCase();
    if (seen.has(key)) return "This address is already saved.";
    seen.add(key);
  }
  return "";
}
