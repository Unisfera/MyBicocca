<script lang="ts">
	import IconMapPin from '~icons/ph/map-pin';
	import IconNavigationArrow from '~icons/ph/navigation-arrow';
	import { m } from '#lib/paraglide/messages.js';
	import Button from '#lib/ui/Button.svelte';
	import IconButton from '#lib/ui/IconButton.svelte';
	import { compact } from '#lib/ui/media.ts';
	import type { Building } from '../catalog.ts';
	import { directionsHref } from '../links.ts';
	import { buildingTitle } from '../names.ts';

	let { building }: { building: Building } = $props();

	const href = $derived(directionsHref(building));
	const label = $derived(m.map_directions_hint({ building: buildingTitle(building) }));
</script>

<!-- In the phone's sheet beside the name, which takes the room of the word. -->
{#if compact.current}
	<IconButton icon={IconNavigationArrow} variant="tonal" {href} {label} />
{:else}
	<Button variant="tonal" size="sm" icon={IconMapPin} {href} {label}>{m.map_directions()}</Button>
{/if}
