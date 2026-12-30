// Only replace the shipped catalogue placeholders. Merchant uploads stay authoritative.
const shots: Record<string, string> = {
  iphone: "desert-titanium",
  phone0: "white-titanium",
  phone2: "black-15",
  phone3: "plus-15",
  c0: "pink-15",
  "USB-C-connector-and-cable": "usb-c",
  AirPod_pro: "airpods-pro",
};
const categories: Record<string, string> = {
  "Mobile Phones": "desert-titanium",
  "Phone Cases": "cases",
  "Tempered Glasses": "glass",
  "Phone Displays": "displays",
  "Chargers & Cables": "chargers",
  "Power Banks": "power",
  Headphones: "audio",
  Wearables: "watch7",
  "Phone Stands": "stands",
  Batteries: "batteries",
};
function asset(key: string, large = false) {
  return "/photography/" + key + (large ? "-1440" : "-480") + ".webp";
}
export function categoryPhoto(name: string) {
  return Object.hasOwn(categories, name) ? asset(categories[name]) : undefined;
}
export function productPhoto(
  product: { image: string; name?: string },
  large = false,
) {
  const key = /^\/(?:preview-assets\/)?([\w-]+)\.webp$/.exec(
    product.image,
  )?.[1];
  if (!key) return product.image;
  if (key === "c7" && product.name === "Galaxy Watch 7")
    return asset("watch7", large);
  return Object.hasOwn(shots, key) ? asset(shots[key], large) : product.image;
}
