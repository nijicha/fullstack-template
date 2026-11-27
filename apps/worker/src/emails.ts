import { APP_NAME } from '@app/config';
import type { Email } from './mailer.ts';

/** Email bodies. Plain text is the source of truth; HTML is a minimal escaped rendering of it. */

const escapeHtml = (s: string) =>
	s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const greeting = (name: string) => (name.trim() ? `Hi ${name.trim()},` : 'Hi,');

function render(to: string, subject: string, paragraphs: string[], action?: { label: string; url: string }): Email {
	const text = [...paragraphs, ...(action ? [`${action.label}: ${action.url}`] : [])].join('\n\n');
	const body = paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('');
	const button = action ? `<p><a href="${escapeHtml(action.url)}">${escapeHtml(action.label)}</a></p>` : '';
	return { to, subject, text: `${text}\n`, html: `<!doctype html><html><body>${body}${button}</body></html>` };
}

export const welcomeEmail = (to: string, name: string) =>
	render(to, `Welcome to ${APP_NAME}`, [
		greeting(name),
		`Thanks for signing up for ${APP_NAME}. Create your first project to get started.`,
	]);

export const verificationEmail = (to: string, name: string, url: string) =>
	render(
		to,
		`Verify your email for ${APP_NAME}`,
		[greeting(name), 'Confirm this is your email address by opening the link below.'],
		{ label: 'Verify email', url },
	);

export const passwordResetEmail = (to: string, name: string, url: string) =>
	render(
		to,
		`Reset your ${APP_NAME} password`,
		[
			greeting(name),
			'Someone asked to reset the password for your account. If that was you, open the link below. It expires in 1 hour.',
			"If you didn't ask for this, you can ignore this email.",
		],
		{ label: 'Reset password', url },
	);
