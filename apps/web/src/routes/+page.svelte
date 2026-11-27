<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<section class="flex flex-col items-start gap-4">
	<h1 class="text-3xl font-semibold tracking-tight">Full-stack TypeScript starter</h1>
	<p class="max-w-prose text-muted-foreground">
		SvelteKit, Elysia, Eden Treaty, Drizzle, Better Auth and BullMQ, all on Bun.
	</p>
	{#if data.user}
		<Button href="/projects">Go to projects</Button>
	{:else}
		<div class="flex gap-2">
			<Button href="/sign-up">Create an account</Button>
			<Button variant="outline" href="/sign-in">Sign in</Button>
		</div>
	{/if}
</section>
