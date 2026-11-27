import { and, type Db, desc, eq, type Project, projects } from '@stack/db';

export interface CreateProjectInput {
	name: string;
	budgetMinor: number;
	currency: string;
}
export type UpdateProjectInput = Partial<CreateProjectInput>;

/** Business logic for projects. No HTTP here: callable from routes, jobs, scripts, tests. */
export interface ProjectsService {
	list(ownerId: string): Promise<Project[]>;
	get(ownerId: string, id: string): Promise<Project | undefined>;
	create(ownerId: string, input: CreateProjectInput): Promise<Project>;
	update(ownerId: string, id: string, input: UpdateProjectInput): Promise<Project | undefined>;
	remove(ownerId: string, id: string): Promise<boolean>;
}

export function assertMinorUnits(value: number): void {
	if (!Number.isSafeInteger(value) || value < 0) {
		throw new RangeError('Money must be a non-negative integer amount of minor units');
	}
}

export function createProjectsService(db: Db): ProjectsService {
	const owned = (ownerId: string, id: string) => and(eq(projects.ownerId, ownerId), eq(projects.id, id));
	return {
		list: (ownerId) =>
			db.select().from(projects).where(eq(projects.ownerId, ownerId)).orderBy(desc(projects.createdAt)),
		async get(ownerId, id) {
			const [row] = await db.select().from(projects).where(owned(ownerId, id)).limit(1);
			return row;
		},
		async create(ownerId, input) {
			assertMinorUnits(input.budgetMinor);
			const [row] = await db
				.insert(projects)
				.values({ ...input, ownerId })
				.returning();
			if (!row) throw new Error('Insert returned no row');
			return row;
		},
		async update(ownerId, id, input) {
			if (input.budgetMinor !== undefined) assertMinorUnits(input.budgetMinor);
			const [row] = await db.update(projects).set(input).where(owned(ownerId, id)).returning();
			return row;
		},
		async remove(ownerId, id) {
			const rows = await db.delete(projects).where(owned(ownerId, id)).returning({ id: projects.id });
			return rows.length > 0;
		},
	};
}
