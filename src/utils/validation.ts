export function isValidEmail(value: string): boolean { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()); }
export function isPositivePrice(value: number): boolean { return Number.isFinite(value) && value > 0; }
