<script lang="ts">
	import '../app.css';
	import { APP_NAME } from '@app/config';
	import favicon from '#lib/assets/favicon.svg';
	import { authClient } from '#lib/auth-client.ts';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { goto, invalidateAll } from '$app/navigation';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	async function signOut() {
		await authClient.signOut();
		await invalidateAll();
		await goto('/');
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon}>
	<title>{APP_NAME}</title>
</svelte:head>

<div class="flex min-h-svh flex-col">
	<header class="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-4 py-3">
		<nav class="flex items-center gap-4">
			<a href="/" class="font-semibold">{APP_NAME}</a>
			{#if data.user}
				<a href="/projects" class="text-sm text-muted-foreground hover:text-foreground">Projects</a>
			{/if}
		</nav>
		<div class="flex items-center gap-3">
			{#if data.user}
				<span class="truncate text-sm text-muted-foreground" data-testid="current-user">{data.user.email}</span>
				<Button variant="outline" size="sm" onclick={signOut}>Sign out</Button>
			{:else}
				<Button variant="ghost" size="sm" href="/sign-in">Sign in</Button>
				<Button size="sm" href="/sign-up">Sign up</Button>
			{/if}
		</div>
	</header>
	<Separator />
	<main class="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
		{@render children()}
	</main>
</div>
