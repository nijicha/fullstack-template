import { describe, expect, it } from 'vitest';
import { safeRedirect, verifyEmailCallback } from './redirect.ts';

describe('safeRedirect', () => {
	it('keeps same-site paths', () => {
		expect(safeRedirect('/projects?tab=2')).toBe('/projects?tab=2');
	});

	it.each([null, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)'])(
		'falls back for %j',
		(target) => {
			expect(safeRedirect(target)).toBe('/projects');
		},
	);
});

describe('verifyEmailCallback', () => {
	it('round-trips redirectTo through the query string', () => {
		const url = new URL(verifyEmailCallback('/projects?tab=2&x=1'), 'http://localhost');
		expect(url.pathname).toBe('/verify-email');
		expect(url.searchParams.get('redirectTo')).toBe('/projects?tab=2&x=1');
	});
});
