<script lang="ts">
	import { authClient } from '#lib/auth-client.ts';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import { useHydrated } from '#lib/hydrated.svelte.ts';

	let { email, callbackURL }: { email: string; callbackURL: string } = $props();

	let pending = $state(false);
	let sent = $state(false);
	let error = $state<string | null>(null);
	const hydrated = useHydrated();

	async function resend() {
		pending = true;
		error = null;
		const result = await authClient.sendVerificationEmail({ email, callbackURL });
		pending = false;
		if (result.error) {
			error = result.error.message ?? 'Could not send the email';
			return;
		}
		sent = true;
	}
</script>

{#if sent}
	<p class="text-sm text-muted-foreground" role="status">A new verification link is on its way to {email}.</p>
{:else}
	<Button
		type="button"
		variant="outline"
		class="w-full"
		onclick={resend}
		disabled={pending || !email || !hydrated.current}
	>
		{#if pending}
			<Spinner data-icon="inline-start" />
		{/if}
		Resend verification email
	</Button>
	{#if error}
		<p class="text-sm text-destructive" role="alert">{error}</p>
	{/if}
{/if}
