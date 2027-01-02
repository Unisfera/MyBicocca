<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import FilterChip from '#lib/ui/FilterChip.svelte';
	import Skeleton from '#lib/ui/Skeleton.svelte';
	import type { DeadlineSource } from '../deadlines.ts';
	import type { DeadlineFilters } from '../filters.ts';
	import { kindFilters } from '../labels.ts';

	interface Props {
		/** Undefined while the deadlines load: bars hold the chips' place, so the list below never moves. */
		filters: DeadlineFilters | undefined;
		onselect: (kinds: ReadonlySet<DeadlineSource>) => void;
	}

	let { filters, onselect }: Props = $props();

	function toggle(source: DeadlineSource) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- handed on, never changed after
		const kinds = new Set(filters?.selected);
		if (!kinds.delete(source)) kinds.add(source);
		onselect(kinds);
	}
</script>

<!-- What is on is the address' to say: a chip pressed reads it again, so "all" stays on when pressed while on. -->
<div
	class="filters"
	role={filters ? 'group' : undefined}
	aria-label={filters ? m.services_deadlines_filters() : undefined}
>
	{#if filters}
		<FilterChip
			label={m.services_filter_all()}
			count={filters.total}
			bind:selected={() => filters.selected.size === 0, () => onselect(new Set())}
		/>
		{#each filters.kinds as { source, count } (source)}
			<FilterChip
				label={kindFilters[source]()}
				{count}
				bind:selected={() => filters.selected.has(source), () => toggle(source)}
			/>
		{/each}
	{:else}
		{#each ['86px', '78px', '92px'] as width (width)}
			<Skeleton {width} height="32px" radius="var(--r-pill)" />
		{/each}
	{/if}
</div>

<style>
	/*
	 * On phones the chips scroll sideways, edge to edge. The width comes from the page container,
	 * not from the chips, so a long row scrolls instead of widening the page. The block padding
	 * leaves room for the focus ring, which the scroller would otherwise clip.
	 */
	.filters {
		display: flex;
		gap: 8px;
		/* A FilterChip's 32 px and the padding. */
		min-block-size: 40px;
		inline-size: calc(100cqi + 2 * var(--gutter));
		margin: -4px calc(-1 * var(--gutter));
		padding: 4px var(--gutter);
		overflow-x: auto;
		/* The chips' room for a finger, 2 to 6px below them: a finger drawn up scrolled the row by that, and nothing else. */
		overflow-y: hidden;
		scrollbar-width: none;
	}
</style>
