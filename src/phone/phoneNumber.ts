const TWO_DIGIT_PREFIXES = new Set(["20", "30", "70"]);

/** Kötőjellel vagy anélkül megadott rövid RP telefonszám egységesítése. */
export function formatPhoneNumber(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 7);
  if (!digits) return "";
  const prefixLength = digits.length >= 2 && TWO_DIGIT_PREFIXES.has(digits.slice(0, 2)) ? 2 : 3;
  if (digits.length < prefixLength) return digits;
  return `${digits.slice(0, prefixLength)}-${digits.slice(prefixLength)}`;
}

export function phoneDigits(value: string): string {
  return value.replace(/\D/g, "");
}
