export function normalizePhone(value) {
  let digits = String(value ?? '').replace(/\D/g, '');
  if (digits.startsWith('54')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  // Mobile prefixes 15 are removed after the area code (2–4 digits).
  if (digits.length === 12) {
    const index = digits.indexOf('15', 2);
    if (index >= 2 && index <= 4) digits = digits.slice(0,index) + digits.slice(index+2);
  }
  if (digits.startsWith('9') && digits.length === 11) digits = digits.slice(1);
  if (digits.length === 10) return `+549${digits}`;
  return null;
}
export function prizeLabel(prize) { return `${prize.name} · ${prize.code}`; }
export function rouletteCounts(eligible, remaining) {
  const awards = Math.min(eligible, remaining);
  return { awards, blanks: Math.max(0, eligible - awards), excess: Math.max(0, remaining - awards) };
}
