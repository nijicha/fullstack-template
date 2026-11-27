/** Money helpers. Amounts are always integer minor units (satang, cents); never floats. */

export function minorDigits(currency: string): number {
	return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

/** "1,234.5" (THB) -> 123450. Parses the string directly, so no float rounding. Returns null if invalid. */
export function parseMajorToMinor(input: string, currency: string): number | null {
	const digits = minorDigits(currency);
	const match = input
		.replaceAll(',', '')
		.trim()
		.match(/^(\d+)(?:\.(\d*))?$/);
	if (!match) return null;
	const [, whole = '0', fraction = ''] = match;
	if (fraction.length > digits) return null;
	const minor = Number(whole + fraction.padEnd(digits, '0'));
	return Number.isSafeInteger(minor) ? minor : null;
}

export function formatMinor(minor: number, currency: string, locale = 'en'): string {
	const digits = minorDigits(currency);
	// Intl takes a number; dividing a safe integer by 10^digits for display only is fine.
	return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(minor / 10 ** digits);
}
