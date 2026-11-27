<script lang="ts">
	import AuthForm from '#lib/components/auth-form.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<AuthForm mode="sign-in" redirectTo={data.redirectTo} notice={data.notice} />
