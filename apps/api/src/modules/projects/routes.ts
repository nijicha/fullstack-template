import { Elysia, t } from 'elysia';
import { authPlugin } from '../auth-plugin.ts';
import type { AuthPort } from '../auth-port.ts';
import { CreateProjectBody, ProjectModel, ProjectParams, UpdateProjectBody } from './model.ts';
import type { ProjectsService } from './service.ts';

const NotFound = t.Object({ message: t.String() });

export const projectsRoutes = (deps: { auth: AuthPort; projects: ProjectsService }) =>
	new Elysia({ prefix: '/projects', tags: ['projects'] })
		.use(authPlugin(deps.auth))
		.get('/', ({ user }) => deps.projects.list(user.id), {
			auth: true,
			response: t.Array(ProjectModel),
			detail: { summary: 'List my projects' },
		})
		.post('/', ({ user, body, status }) => deps.projects.create(user.id, body).then((p) => status(201, p)), {
			auth: true,
			body: CreateProjectBody,
			response: { 201: ProjectModel },
			detail: { summary: 'Create a project' },
		})
		.get(
			'/:id',
			async ({ user, params, status }) =>
				(await deps.projects.get(user.id, params.id)) ?? status(404, { message: 'Project not found' }),
			{ auth: true, params: ProjectParams, response: { 200: ProjectModel, 404: NotFound } },
		)
		.patch(
			'/:id',
			async ({ user, params, body, status }) =>
				(await deps.projects.update(user.id, params.id, body)) ?? status(404, { message: 'Project not found' }),
			{ auth: true, params: ProjectParams, body: UpdateProjectBody, response: { 200: ProjectModel, 404: NotFound } },
		)
		.delete(
			'/:id',
			async ({ user, params, status }) =>
				(await deps.projects.remove(user.id, params.id))
					? status(204, undefined)
					: status(404, { message: 'Project not found' }),
			{ auth: true, params: ProjectParams, response: { 204: t.Void(), 404: NotFound } },
		);
