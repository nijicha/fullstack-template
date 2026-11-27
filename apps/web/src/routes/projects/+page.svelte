<script lang="ts">
	import { DEFAULT_CURRENCY } from '@app/config';
	import FolderIcon from '@lucide/svelte/icons/folder';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Empty from '#lib/components/ui/empty/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { formatMinor } from '#lib/money.ts';
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let pending = $state(false);
	const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });
</script>

<div class="flex flex-col gap-8">
	<h1 class="text-2xl font-semibold tracking-tight">Projects</h1>

	<Card.Root>
		<Card.Header>
			<Card.Title>New project</Card.Title>
			<Card.Description
				>Budgets are stored as integer minor units (cents); enter them as a normal amount.</Card.Description
			>
		</Card.Header>
		<Card.Content>
			<form
				id="create-project"
				method="POST"
				action="?/create"
				use:enhance={() => {
					pending = true;
					return async ({ update }) => {
						await update();
						pending = false;
					};
				}}
			>
				<Field.FieldGroup class="sm:flex-row sm:items-end">
					<Field.Field data-invalid={form?.message ? true : undefined}>
						<Field.FieldLabel for="name">Name</Field.FieldLabel>
						<Input id="name" name="name" required maxlength={120} value={form?.name ?? ''} />
					</Field.Field>
					<Field.Field>
						<Field.FieldLabel for="budget">Budget ({DEFAULT_CURRENCY})</Field.FieldLabel>
						<Input id="budget" name="budget" inputmode="decimal" placeholder="0.00" value={form?.budget ?? ''} />
					</Field.Field>
					<Button type="submit" disabled={pending}>
						{#if pending}
							<Spinner data-icon="inline-start" />
						{/if}
						Create
					</Button>
				</Field.FieldGroup>
			</form>
		</Card.Content>
		{#if form?.message}
			<Card.Footer>
				<Alert.Root variant="destructive">
					<Alert.Title>{form.message}</Alert.Title>
				</Alert.Root>
			</Card.Footer>
		{/if}
	</Card.Root>

	{#if data.projects.length === 0}
		<Empty.Root>
			<Empty.Header>
				<Empty.Media variant="icon"><FolderIcon /></Empty.Media>
				<Empty.Title>No projects yet</Empty.Title>
				<Empty.Description>Create your first project above.</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{:else}
		<Table.Root>
			<Table.Header>
				<Table.Row>
					<Table.Head>Name</Table.Head>
					<Table.Head class="text-right">Budget</Table.Head>
					<Table.Head class="text-right">Created</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each data.projects as project (project.id)}
					<Table.Row data-testid="project-row">
						<Table.Cell class="font-medium">{project.name}</Table.Cell>
						<Table.Cell class="text-right tabular-nums"
							>{formatMinor(project.budgetMinor, project.currency)}</Table.Cell
						>
						<Table.Cell class="text-right text-muted-foreground"
							>{dateFormat.format(new Date(project.createdAt))}</Table.Cell
						>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	{/if}
</div>
