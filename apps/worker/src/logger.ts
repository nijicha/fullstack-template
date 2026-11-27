export interface Logger {
	info(message: string, fields?: Record<string, unknown>): void;
	warn(message: string, fields?: Record<string, unknown>): void;
	error(message: string, fields?: Record<string, unknown>): void;
}

/** Minimal JSON-lines logger: one object per line, easy to ship to any log backend. */
export function createLogger(base: Record<string, unknown> = {}): Logger {
	const write = (level: string, message: string, fields?: Record<string, unknown>) => {
		const line = JSON.stringify({ time: new Date().toISOString(), level, message, ...base, ...fields });
		(level === 'error' ? console.error : console.log)(line);
	};
	return {
		info: (m, f) => write('info', m, f),
		warn: (m, f) => write('warn', m, f),
		error: (m, f) => write('error', m, f),
	};
}
