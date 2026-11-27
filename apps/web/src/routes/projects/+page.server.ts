import { DEFAULT_CURRENCY } from '@app/config';
import { error, fail } from '@sveltejs/kit';
import { parseMajorToMinor } from '#lib/money.ts';
import { createApi } from '#lib/server/api.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { data, error: apiError } = await createApi(event).projects.get();
	if (apiError) error(apiError.status === 401 ? 401 : 502, 'Could not load projects');
	return { projects: data };
};

export const actions = {
	create: async (event) => {
		const form = await event.request.formData();
		const name = String(form.get('name') ?? '').trim();
		const budget = String(form.get('budget') ?? '0');
		const currency = DEFAULT_CURRENCY;

		const budgetMinor = parseMajorToMinor(budget || '0', currency);
		if (!name) return fail(400, { name, budget, message: 'Name is required' });
		if (budgetMinor === null)
			return fail(400, { name, budget, message: 'Budget must be an amount like 1500 or 1500.50' });

		const { error: apiError } = await createApi(event).projects.post({ name, budgetMinor, currency });
		if (apiError) {
			const message = apiError.status === 422 ? 'The API rejected those values' : 'Could not create project';
			return fail(apiError.status === 422 ? 400 : 502, { name, budget, message });
		}
		return { created: true };
	},
} satisfies Actions;
