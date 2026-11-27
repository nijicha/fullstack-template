<script lang="ts">
	import { authClient } from '#lib/auth-client.ts';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import { useHydrated } from '#lib/hydrated.svelte.ts';
	import { goto, invalidateAll } from '$app/navigation';

	let {
		mode,
		redirectTo,
		notice = null,
	}: { mode: 'sign-in' | 'sign-up'; redirectTo: string; notice?: string | null } = $props();

	let name = $state('');
	let email = $state('');
	let password = $state('');
	let error = $state<string | null>(null);
	let pending = $state(false);
	/** Set after sign-up when the server requires email verification before sign-in. */
	let checkEmail = $state(false);
	const hydrated = useHydrated();

	const isSignUp = $derived(mode === 'sign-up');

	async function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		pending = true;
		error = null;
		const result = isSignUp
			? await authClient.signUp.email({ name, email, password, callbackURL: redirectTo })
			: await authClient.signIn.email({ email, password });
		pending = false;
		if (result.error) {
			error = result.error.message ?? 'Something went wrong';
			return;
		}
		// No session token means the account must be verified first.
		if (isSignUp && !result.data?.token) {
			checkEmail = true;
			return;
		}
		await invalidateAll();
		await goto(redirectTo);
	}
</script>

<Card.Root class="mx-auto w-full max-w-sm">
	<Card.Header>
		<Card.Title>{isSignUp ? 'Create an account' : 'Sign in'}</Card.Title>
		<Card.Description>
			{isSignUp ? 'Use your email and a password of at least 8 characters.' : 'Welcome back.'}
		</Card.Description>
	</Card.Header>
	<Card.Content>
		{#if checkEmail}
			<Alert.Root>
				<Alert.Title>Check your email</Alert.Title>
				<Alert.Description>We sent a verification link to {email}. Open it to finish signing up.</Alert.Description>
			</Alert.Root>
		{:else}
			{#if notice}
				<Alert.Root class="mb-4">
					<Alert.Title>{notice}</Alert.Title>
				</Alert.Root>
			{/if}
			<form id="auth-form" method="POST" {onsubmit}>
				<Field.FieldGroup>
					{#if isSignUp}
						<Field.Field>
							<Field.FieldLabel for="name">Name</Field.FieldLabel>
							<Input id="name" name="name" autocomplete="name" required bind:value={name} />
						</Field.Field>
					{/if}
					<Field.Field>
						<Field.FieldLabel for="email">Email</Field.FieldLabel>
						<Input id="email" name="email" type="email" autocomplete="email" required bind:value={email} />
					</Field.Field>
					<Field.Field data-invalid={error ? true : undefined}>
						<Field.FieldLabel for="password">Password</Field.FieldLabel>
						<Input
							id="password"
							name="password"
							type="password"
							minlength={8}
							autocomplete={isSignUp ? 'new-password' : 'current-password'}
							required
							aria-invalid={error ? true : undefined}
							bind:value={password}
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
		{#if !checkEmail}
			<Button type="submit" form="auth-form" class="w-full" disabled={pending || !hydrated.current}>
				{#if pending}
					<Spinner data-icon="inline-start" />
				{/if}
				{isSignUp ? 'Sign up' : 'Sign in'}
			</Button>
		{/if}
		<p class="text-sm text-muted-foreground">
			{#if isSignUp}
				Already have an account? <a class="underline" href="/sign-in">Sign in</a>
			{:else}
				<a class="underline" href="/forgot-password">Forgot password?</a>
				· New here? <a class="underline" href="/sign-up">Create an account</a>
			{/if}
		</p>
	</Card.Footer>
</Card.Root>
