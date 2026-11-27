/**
 * `true` once the component has hydrated. Auth forms submit through JS only, so their
 * buttons stay disabled until then: an early click can't fall back to a native submit
 * (and method="POST" keeps credentials out of URLs even if it did).
 */
export function useHydrated() {
	let hydrated = $state(false);
	$effect(() => {
		hydrated = true;
	});
	return {
		get current() {
			return hydrated;
		},
	};
}
