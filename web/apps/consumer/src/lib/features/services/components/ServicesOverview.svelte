<script lang="ts">
	import IconArrowClockwise from '~icons/ph/arrow-clockwise';
	import IconArrowRight from '~icons/ph/arrow-right';
	import IconCalendarCheck from '~icons/ph/calendar-check-duotone';
	import IconFunnelX from '~icons/ph/funnel-x-duotone';
	import IconMagnifyingGlass from '~icons/ph/magnifying-glass';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { now } from '#lib/data/clock.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Button from '#lib/ui/Button.svelte';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import IconButton from '#lib/ui/IconButton.svelte';
	import { LoadingGate } from '#lib/ui/loadingGate.svelte.ts';
	import { expanded } from '#lib/ui/media.ts';
	import Page from '#lib/ui/Page.svelte';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import PullToRefresh from '#lib/ui/PullToRefresh.svelte';
	import SectionHeader from '#lib/ui/SectionHeader.svelte';
	import type { DeadlinesQuery } from '../deadlines.svelte.ts';
	import { parseKinds, type DeadlineSource } from '../deadlines.ts';
	import { deadlineFilters, kindSearch } from '../filters.ts';
	import { staleLine } from '../labels.ts';
	import DeadlineBoard from './DeadlineBoard.svelte';
	import DeadlineFilters from './DeadlineFilters.svelte';
	import DeadlinesError from './DeadlinesError.svelte';
	import DeadlinesSkeleton from './DeadlinesSkeleton.svelte';
	import DeadlineTimeline from './DeadlineTimeline.svelte';
	import PartialNotice from './PartialNotice.svelte';
	import StaleNotice from './StaleNotice.svelte';

	interface Props {
		deadlines: DeadlinesQuery;
	}

	let { deadlines }: Props = $props();

	/** About as long as the month beside it; the rest is a click away. */
	const PREVIEW = 5;

	const gate = new LoadingGate(() => deadlines.status === 'pending');
	/** Skeletons hold the final layout from the start; they fade in only after 150 ms. */
	const loading = $derived(deadlines.status === 'pending' || gate.visible);
	const all = $derived(deadlines.data ?? []);
	const kinds = $derived(parseKinds(page.url.searchParams.get('kind')));
	const filters = $derived(loading ? undefined : deadlineFilters(all, kinds));
	const shown = $derived(filters?.shown ?? []);
	const upcoming = $derived(shown.slice(0, PREVIEW));
	/** An empty list counts only when every source is in it. */
	const unchecked = $derived(
		deadlines.data === undefined || (all.length === 0 && !deadlines.complete)
	);
	/** The month holds its column while loading and whenever there is a deadline to put on it. */
	const month = $derived(loading || (!unchecked && all.length > 0));
	const subtitle = $derived(
		!loading && deadlines.stale && deadlines.updatedAt !== undefined
			? staleLine(deadlines.updatedAt, now.current)
			: undefined
	);

	/** In the address, as on the deadlines' own page. */
	function setKinds(next: ReadonlySet<DeadlineSource>) {
		void goto(resolve(`services${kindSearch(next)}`), { replace: true, reset: false });
	}
</script>

{#snippet refresh()}
	<IconButton
		icon={IconArrowClockwise}
		label={m.services_refresh()}
		variant="outline"
		loading={deadlines.refreshing}
		disabled={loading}
		onclick={() => void deadlines.refresh()}
	/>
{/snippet}

<!--
	Beside the services column: what is coming up, with the month beside it on wide screens.
	Nothing sits below the timeline but its own notices, so the deadlines that replace a skeleton
	move nothing; with none to list, the filters' row goes and the message takes its place.
-->
<!-- Below 1024 px a pull refreshes, in place of the button. -->
<PullToRefresh onrefresh={() => deadlines.refresh()} refreshing={deadlines.refreshing}>
	<Page width="dashboard">
		<PageHeader
			title={m.shell_services()}
			{subtitle}
			actions={expanded.current ? refresh : undefined}
		/>

		<section aria-labelledby="services-upcoming">
			<SectionHeader id="services-upcoming" title={m.services_upcoming_title()} />
			{#if loading || filters}
				<DeadlineFilters {filters} onselect={setKinds} />
			{/if}
			<DeadlineBoard deadlines={shown} today={deadlines.today} {loading} {month}>
				{#if loading}
					<DeadlinesSkeleton rows={PREVIEW} dense />
				{:else if unchecked}
					<div class="card"><DeadlinesError {deadlines} /></div>
				{:else}
					{#if filters}<PartialNotice {deadlines} />{/if}
					{#if upcoming.length > 0}
						<DeadlineTimeline deadlines={upcoming} today={deadlines.today} dense anchors />
						<!-- The way to all of them, at the end of the list it goes on from: with the same filters on, or those past the preview would be out of reach. -->
						<div class="all">
							<Button
								variant="ghost"
								size="sm"
								trailingIcon={IconArrowRight}
								href={resolve(`services/deadlines${kindSearch(kinds)}`)}
							>
								{m.services_upcoming_all()}
							</Button>
						</div>
					{:else if filters}
						<div class="card">
							<EmptyState icon={IconFunnelX} title={m.services_deadlines_filtered_none()}>
								{#snippet action()}
									<Button variant="tonal" onclick={() => setKinds(new Set())}>
										{m.services_deadlines_show_all()}
									</Button>
								{/snippet}
							</EmptyState>
						</div>
					{:else}
						<div class="card">
							<EmptyState
								icon={IconCalendarCheck}
								title={m.services_deadlines_none_title()}
								body={m.services_deadlines_none_body()}
							>
								{#snippet action()}
									<Button
										variant="tonal"
										icon={IconMagnifyingGlass}
										href={resolve('services/exams/book')}
									>
										{m.services_deadlines_none_action()}
									</Button>
								{/snippet}
							</EmptyState>
						</div>
					{/if}
					<StaleNotice {deadlines} />
				{/if}
			</DeadlineBoard>
		</section>
	</Page>
</PullToRefresh>

<style>
	section {
		display: grid;
		gap: var(--sp-3);
		align-content: start;
		min-inline-size: 0;
	}

	/* On the cards' edge, past the dates and the line. */
	.all {
		margin-block-start: calc(-1 * var(--sp-3));
		padding-inline-start: 62px;
	}

	.card {
		border-radius: var(--r-lg);
		background: var(--surface);
		box-shadow: var(--elev-1), var(--inner-light);
	}
</style>
