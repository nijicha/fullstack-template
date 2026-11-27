<script lang="ts">
	import { authClient } from '#lib/auth-client.ts';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import { useHydrated } from '#lib/hydrated.svelte.ts';

	let email = $state('');
	let pending = $state(false);
	let sent = $state(false);
	let error = $state<string | null>(null);
	const hydrated = useHydrated();

	async function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		pending = true;
		error = null;
		const result = await authClient.requestPasswordReset({ email, redirectTo: '/reset-password' });
		pending = false;
		// Same message whether or not the account exists, so the form can't be used to probe emails.
		if (result.error && result.error.status !== 404) {
			error = result.error.message ?? 'Something went wrong';
			return;
		}
		sent = true;
	}
</script>

<Card.Root class="mx-auto w-full max-w-sm">
	<Card.Header>
		<Card.Title>Reset your password</Card.Title>
		<Card.Description>We'll email you a link to choose a new password.</Card.Description>
	</Card.Header>
	<Card.Content>
		{#if sent}
			<Alert.Root>
				<Alert.Title>Check your email</Alert.Title>
				<Alert.Description
					>If an account exists for {email}, a reset link is on its way. It expires in 1 hour.</Alert.Description
				>
			</Alert.Root>
		{:else}
			<form id="forgot-form" method="POST" {onsubmit}>
				<Field.FieldGroup>
					<Field.Field>
						<Field.FieldLabel for="email">Email</Field.FieldLabel>
						<Input id="email" name="email" type="email" autocomplete="email" required bind:value={email} />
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
		{#if !sent}
			<Button type="submit" form="forgot-form" class="w-full" disabled={pending || !hydrated.current}>
				{#if pending}
					<Spinner data-icon="inline-start" />
				{/if}
				Send reset link
			</Button>
		{/if}
		<p class="text-sm text-muted-foreground"><a class="underline" href="/sign-in">Back to sign in</a></p>
	</Card.Footer>
</Card.Root>
