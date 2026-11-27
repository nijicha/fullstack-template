import { defineConfig } from 'drizzle-kit';

// `generate` only diffs the schema against the migrations folder; it never touches a database.
export default defineConfig({
	dialect: 'postgresql',
	schema: './src/schema/index.ts',
	out: './migrations',
	casing: 'snake_case',
	strict: true,
	verbose: true,
});
