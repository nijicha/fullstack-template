import { t } from 'elysia';

export const ProjectModel = t.Object({
	id: t.String({ format: 'uuid' }),
	ownerId: t.String(),
	name: t.String(),
	budgetMinor: t.Integer({ description: 'Budget in minor units (e.g. satang). 12345 = 123.45 THB' }),
	currency: t.String(),
	createdAt: t.Date(),
	updatedAt: t.Date(),
});

export const CreateProjectBody = t.Object({
	name: t.String({ minLength: 1, maxLength: 120 }),
	budgetMinor: t.Integer({ minimum: 0, maximum: 2_147_483_647, default: 0 }),
	currency: t.String({ pattern: '^[A-Z]{3}$', default: 'THB' }),
});

export const UpdateProjectBody = t.Partial(CreateProjectBody);
export const ProjectParams = t.Object({ id: t.String({ format: 'uuid' }) });
