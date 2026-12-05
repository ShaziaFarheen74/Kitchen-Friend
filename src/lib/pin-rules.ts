// Shared (client + server) validation for phone numbers and PINs.

/** Accepts "98765 43210", "+91 98765-43210", "09876543210"; returns 10 digits or null. */
export function normalizePhone(input: string): string | null {
  let d = (input || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

const WEAK = new Set(["1234", "4321", "0123", "1212", "6969", "2580", "0852", "1122", "1004", "2000", "2468", "1357"]);

/** Returns an error message for a PIN that is malformed or too easy to guess. */
export function pinProblem(pin: string): string | null {
  if (!/^\d{4}$/.test(pin)) return "Please enter 4 digits.";
  if (/^(\d)\1{3}$/.test(pin) || WEAK.has(pin)) return "That PIN is easy to guess. Try another.";
  const digits = pin.split("").map(Number);
  const asc = digits.every((d, i) => i === 0 || d === digits[i - 1] + 1);
  const desc = digits.every((d, i) => i === 0 || d === digits[i - 1] - 1);
  if (asc || desc) return "That PIN is easy to guess. Try another.";
  return null;
}

export const MAX_PIN_FAILURES = 5;
export const LOCK_MINUTES = 15;
