<script lang="ts">
	import ResendVerification from '#lib/components/resend-verification.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { verifyEmailCallback } from '#lib/redirect.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let email = $state('');
</script>

<Card.Root class="mx-auto w-full max-w-sm">
	<Card.Header>
		<Card.Title
			>{data.expired ? 'This verification link has expired' : "This verification link isn't valid"}</Card.Title
		>
		<Card.Description>Enter your email and we'll send you a new one.</Card.Description>
	</Card.Header>
	<Card.Content>
		<Field.FieldGroup>
			<Field.Field>
				<Field.FieldLabel for="email">Email</Field.FieldLabel>
				<Input id="email" name="email" type="email" autocomplete="email" required bind:value={email} />
			</Field.Field>
			<ResendVerification {email} callbackURL={verifyEmailCallback(data.redirectTo)} />
		</Field.FieldGroup>
	</Card.Content>
	<Card.Footer>
		<p class="text-sm text-muted-foreground"><a class="underline" href="/sign-in">Back to sign in</a></p>
	</Card.Footer>
</Card.Root>
