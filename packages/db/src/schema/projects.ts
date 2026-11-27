import { DEFAULT_CURRENCY } from '@app/config';
import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth.ts';

export const projects = pgTable(
	'projects',
	{
		id: uuid().primaryKey().defaultRandom(),
		ownerId: text()
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		name: text().notNull(),
		/** Money is always integer minor units (e.g. cents). Never floats. */
		budgetMinor: integer().notNull().default(0),
		currency: text().notNull().default(DEFAULT_CURRENCY),
		createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp({ withTimezone: true })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date()),
	},
	(t) => [index('projects_owner_id_idx').on(t.ownerId)],
);

export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;
