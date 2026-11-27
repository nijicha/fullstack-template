import { env } from './env.ts';

const HOP_BY_HOP = ['connection', 'keep-alive', 'transfer-encoding', 'content-length', 'content-encoding', 'host'];

/**
 * Forwards /api/auth/* from the browser to the API, so auth cookies are set on
 * the web origin and the browser never talks to the API directly (no CORS).
 */
export async function proxyToApi(request: Request, clientAddress: string): Promise<Response> {
	const url = new URL(request.url);
	const target = new URL(url.pathname + url.search, env().API_URL);
	const headers = new Headers(request.headers);
	for (const h of HOP_BY_HOP) headers.delete(h);
	headers.set('x-forwarded-for', clientAddress);
	headers.set('x-forwarded-host', url.host);
	headers.set('x-forwarded-proto', url.protocol.replace(':', ''));

	const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
	const upstream = await fetch(target, {
		method: request.method,
		headers,
		body: hasBody ? await request.arrayBuffer() : undefined,
		redirect: 'manual',
	});

	const responseHeaders = new Headers(upstream.headers);
	for (const h of HOP_BY_HOP) responseHeaders.delete(h);
	return new Response(upstream.body, {
		status: upstream.status,
		statusText: upstream.statusText,
		headers: responseHeaders,
	});
}
