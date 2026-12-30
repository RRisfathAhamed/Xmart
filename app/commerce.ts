export const districts =
  "Ampara,Anuradhapura,Badulla,Batticaloa,Colombo,Galle,Gampaha,Hambantota,Jaffna,Kalutara,Kandy,Kegalle,Kilinochchi,Kurunegala,Mannar,Matale,Matara,Monaragala,Mullaitivu,Nuwara Eliya,Polonnaruwa,Puttalam,Ratnapura,Trincomalee,Vavuniya".split(
    ",",
  );
export function districtRate(
  zones: any[],
  district: string,
  service: string,
  base: number,
) {
  const match = zones.find(
    (x) => x.active && x.district === district && x.service === service,
  );
  return match ? Number(match.rate) : base;
}
// Distribute discounts using cumulative cents, so no rounding remainder is lost.
function allocate(amount: number, bases: number[]) {
  const total = bases.reduce((a, b) => a + b, 0);
  let used = 0,
    previous = 0;
  return bases.map((n) => {
    used += n;
    const next = total ? Math.round((used * amount) / total) : 0;
    const share = next - previous;
    previous = next;
    return share;
  });
}
export function calculateTax(
  lines: any[],
  rules: any[],
  coupon: number,
  rewards: number,
  eligible: Set<string>,
) {
  const net = lines.map((l) => Math.round((l.unit * l.qty - l.discount) * 100));
  const couponShare = allocate(
    coupon,
    lines.map((l, i) => (eligible.has(l.id) ? net[i] : 0)),
  );
  const reduced = net.map((n, i) => n - couponShare[i]);
  const rewardShare = allocate(rewards, reduced);
  let tax = 0,
    includedTax = 0;
  lines.forEach((l, i) => {
    const basis = Math.max(0, reduced[i] - rewardShare[i]);
    const rule = rules.find(
      (r) => r.active && r.name.toLowerCase() === l.taxClass?.toLowerCase(),
    );
    if (rule) {
      const bps = Math.round(Number(rule.rate) * 100);
      const cents = Math.round(
        (basis * bps) / (rule.inclusive ? 10000 + bps : 10000),
      );
      l.taxRate = rule.rate;
      l.taxIncluded = rule.inclusive;
      l.tax = cents / 100;
      if (rule.inclusive) includedTax += cents;
      else tax += cents;
    }
    l.netAmount = basis / 100;
  });
  return { tax, includedTax };
}
