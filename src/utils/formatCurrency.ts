const currencyFormatter = new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' });
export function formatCurrency(amount: number): string {
  if (!Number.isFinite(amount)) throw new RangeError('Amount must be a finite number.');
  return currencyFormatter.format(amount);
}
