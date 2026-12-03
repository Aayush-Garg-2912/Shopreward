// ==========================================
// ShopReward - Indian Currency & Date Formatting
// ==========================================

/**
 * Formats integer paise into clean Indian Rupee string (e.g. ₹1,250 or ₹99.50)
 * Uses integer paise to ensure zero floating point rounding bugs.
 */
export function formatINR(paise: number): string {
  const safePaise = Math.round(Number(paise) || 0);
  const rupees = safePaise / 100;

  // Use Indian number formatting (Lakhs and Crores)
  const isFractional = safePaise % 100 !== 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: isFractional ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);

  return `₹${formatted}`;
}

/**
 * Converts integer paise to float rupees for calculations/inputs
 */
export function paiseToRupees(paise: number): number {
  return (Number(paise) || 0) / 100;
}

/**
 * Converts rupees input into integer paise (e.g. 150.50 -> 15050)
 */
export function rupeesToPaise(rupees: number | string): number {
  const numeric = typeof rupees === 'string' ? parseFloat(rupees) : rupees;
  if (isNaN(numeric) || numeric < 0) return 0;
  return Math.round(numeric * 100);
}

/**
 * Formats date into Indian English standard: e.g. "23 Nov 2026, 07:45 PM"
 */
export function formatDateIndian(dateInput: Date | string): string {
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return '-';

    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return String(dateInput);
  }
}

/**
 * Formats date only: e.g. "23 Nov 2026"
 */
export function formatDateOnly(dateInput: Date | string): string {
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return '-';

    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return String(dateInput);
  }
}

/**
 * Returns current year-month string in IST timezone (e.g. "2026-11")
 */
export function getCurrentYearMonth(): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  });
  // en-CA outputs YYYY-MM
  return formatter.format(now);
}

/**
 * Returns human readable month: e.g. "2026-11" -> "November 2026"
 */
export function getMonthNameIndian(yearMonth: string): string {
  const [year, month] = yearMonth.split('-');
  const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
  return new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}
