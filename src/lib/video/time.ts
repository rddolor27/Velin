/**
 * Seconds → "m:ss.cc", or "h:mm:ss.cc" from an hour up. `decimals` (0–3) sets
 * the fractional digits.
 */
export function formatTimecode(seconds: number, decimals = 2): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const scale = 10 ** decimals;
  // Round once at the shown precision, so 59.999 reads 1:00.00 rather than 0:60.00.
  const ticks = Math.round(safe * scale);
  const whole = Math.floor(ticks / scale);
  const s = String(whole % 60).padStart(2, "0");
  const m = Math.floor(whole / 60) % 60;
  const h = Math.floor(whole / 3600);
  const frac = decimals > 0 ? `.${String(ticks % scale).padStart(decimals, "0")}` : "";
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}${frac}` : `${m}:${s}${frac}`;
}

const WHOLE = /^\d+$/;
const DECIMAL = /^(\d+(\.\d*)?|\.\d+)$/;

/**
 * "62.5", "1:02.5" or "1:02:03.25" → seconds. Minutes and seconds after the
 * first field must be under 60. Returns null for anything else.
 */
export function parseTimecode(input: string): number | null {
  const fields = input.trim().split(":");
  if (fields.length > 3) return null;
  const last = fields.pop()!;
  if (!DECIMAL.test(last) || !fields.every((f) => WHOLE.test(f))) return null;

  const seconds = parseFloat(last);
  const leading = fields.map(Number); // [minutes] or [hours, minutes]
  if (leading.length > 0 && seconds >= 60) return null;
  if (leading.length === 2 && leading[1] >= 60) return null;
  const minutes = leading.reduce((acc, n) => acc * 60 + n, 0);
  return minutes * 60 + seconds;
}
