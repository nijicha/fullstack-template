<script lang="ts">
	import { authClient } from '#lib/auth-client.ts';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import { useHydrated } from '#lib/hydrated.svelte.ts';
	import { goto } from '$app/navigation';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let password = $state('');
	let confirm = $state('');
	let pending = $state(false);
	let error = $state<string | null>(null);
	const hydrated = useHydrated();
	const usable = $derived(Boolean(data.token) && !data.invalid);

	async function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		if (!data.token) return;
		if (password !== confirm) {
			error = "The passwords don't match.";
			return;
		}
		pending = true;
		error = null;
		const result = await authClient.resetPassword({ newPassword: password, token: data.token });
		pending = false;
		if (result.error) {
			error = result.error.message ?? 'Something went wrong';
			return;
		}
		await goto('/sign-in?notice=password-reset');
	}
</script>

<Card.Root class="mx-auto w-full max-w-sm">
	<Card.Header>
		<Card.Title>Choose a new password</Card.Title>
		<Card.Description>At least 8 characters. Updating it signs you out on your other devices.</Card.Description>
	</Card.Header>
	<Card.Content>
		{#if !usable}
			<Alert.Root variant="destructive">
				<Alert.Title>This reset link has expired or was already used</Alert.Title>
				<Alert.Description>Request a new one and use it within an hour.</Alert.Description>
			</Alert.Root>
		{:else}
			<form id="reset-form" method="POST" {onsubmit}>
				<Field.FieldGroup>
					<Field.Field>
						<Field.FieldLabel for="password">New password</Field.FieldLabel>
						<Input
							id="password"
							name="password"
							type="password"
							minlength={8}
							autocomplete="new-password"
							required
							bind:value={password}
						/>
					</Field.Field>
					<Field.Field data-invalid={error ? true : undefined}>
						<Field.FieldLabel for="confirm">Confirm new password</Field.FieldLabel>
						<Input
							id="confirm"
							name="confirm"
							type="password"
							minlength={8}
							autocomplete="new-password"
							required
							aria-invalid={error ? true : undefined}
							bind:value={confirm}
						/>
					</Field.Field>
					{#if error}
						<Alert.Root variant="destructive">
							<Alert.Title>{error}</Alert.Title>
						</Alert.Root>
					{/if}
				</Field.FieldGroup>
			</form>
		{/if}
	</Card.Content>
	<Card.Footer class="flex flex-col gap-3">
		{#if usable}
			<Button type="submit" form="reset-form" class="w-full" disabled={pending || !hydrated.current}>
				{#if pending}
					<Spinner data-icon="inline-start" />
				{/if}
				Update password
			</Button>
		{:else}
			<Button href="/forgot-password" class="w-full">Request a new link</Button>
		{/if}
	</Card.Footer>
</Card.Root>
