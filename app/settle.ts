type Bill = { id: string; amount: number; fresh: boolean };
export function allocate(
  bills: Bill[],
  prior: number,
  deposit: number,
  limit: number,
  pick: string[] = [],
) {
  const chosen = bills.filter((b) => pick.includes(b.id));
  if (
    pick.length &&
    (prior < 0 ||
      chosen.length !== pick.length ||
      chosen.reduce((s, b) => s + b.amount, 0) !== deposit)
  )
    throw Error(
      "Custom allocation requires the exact selected total and no previous shortfall.",
    );
  let wallet = prior + deposit;
  const cleared: string[] = [];
  for (const bill of pick.length ? chosen : bills) {
    const tolerance =
      bills.length === 1 && bill.fresh && prior === 0 && deposit > 0
        ? limit
        : 0;
    if (wallet + tolerance < bill.amount) break;
    wallet -= bill.amount;
    cleared.push(bill.id);
  }
  return { wallet, cleared };
}
