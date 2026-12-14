export function formatCurrency(amount: number, currency = 'ZAR'): string {
  if (!Number.isFinite(amount)) throw new RangeError('Amount must be a finite number.');
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency }).format(amount);
}
