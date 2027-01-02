<script lang="ts">
	import IconArrowClockwise from '~icons/ph/arrow-clockwise';
	import IconCalendarCheck from '~icons/ph/calendar-check-duotone';
	import IconFunnelX from '~icons/ph/funnel-x-duotone';
	import IconMagnifyingGlass from '~icons/ph/magnifying-glass';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { now } from '#lib/data/clock.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { shellHref } from '#lib/shell/nav.ts';
	import Button from '#lib/ui/Button.svelte';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import IconButton from '#lib/ui/IconButton.svelte';
	import { LoadingGate } from '#lib/ui/loadingGate.svelte.ts';
	import { expanded } from '#lib/ui/media.ts';
	import Page from '#lib/ui/Page.svelte';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import PullToRefresh from '#lib/ui/PullToRefresh.svelte';
	import { useDeadlines } from '../deadlines.svelte.ts';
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

	const deadlines = useDeadlines();
	const gate = new LoadingGate(() => deadlines.status === 'pending');
	/**
	 * The skeleton holds the timeline's place from the start and fades in after 150 ms. Everything
	 * that depends on the data (subtitle, filters, list) follows this flag, so it all changes in
	 * the frame that removes the skeleton and nothing on screen shifts.
	 */
	const loading = $derived(deadlines.status === 'pending' || gate.visible);

	const kinds = $derived(parseKinds(page.url.searchParams.get('kind')));
	const all = $derived(deadlines.data ?? []);
	const filters = $derived(loading ? undefined : deadlineFilters(all, kinds));
	const shown = $derived(filters?.shown ?? []);
	/** An empty list counts only when every source is in it. */
	const unchecked = $derived(
		deadlines.data === undefined || (all.length === 0 && !deadlines.complete)
	);

	/**
	 * It turns into the warning when a refresh fails over the data shown; with nothing listed, the
	 * empty or error state below says it once.
	 */
	const subtitle = $derived.by(() => {
		if (loading) return m.common_loading();
		if (unchecked) return m.services_deadlines_subtitle_unknown();
		if (all.length === 0) return undefined;
		if (deadlines.stale && deadlines.updatedAt !== undefined)
			return staleLine(deadlines.updatedAt, now.current);
		if (shown.length < all.length)
			return m.services_deadlines_subtitle_filtered({ shown: shown.length, count: all.length });
		return m.services_deadlines_subtitle({ count: all.length });
	});

	/** The filter lives in the URL, so a reload keeps it; changing it replaces the history entry. */
	function setKinds(next: ReadonlySet<DeadlineSource>) {
		void goto(resolve(`services/deadlines${kindSearch(next)}`), { replace: true, reset: false });
	}
</script>

<svelte:head>
	<title>{m.shell_service_deadlines()} · {m.app_name()}</title>
</svelte:head>

{#snippet chips()}
	<DeadlineFilters {filters} onselect={setKinds} />
{/snippet}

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

<!-- Below 1024 px a pull refreshes, in place of the button. -->
<PullToRefresh onrefresh={() => deadlines.refresh()} refreshing={deadlines.refreshing}>
	<Page width="dashboard">
		<PageHeader
			title={m.shell_service_deadlines()}
			{subtitle}
			back={{ href: shellHref('services'), label: m.shell_services() }}
			actions={expanded.current ? refresh : undefined}
			meta={loading || filters ? chips : undefined}
			pinMeta
		/>

		<DeadlineBoard
			deadlines={shown}
			today={deadlines.today}
			{loading}
			month={loading || (!unchecked && all.length > 0)}
		>
			{#if loading}
				<DeadlinesSkeleton rows={5} />
			{:else if unchecked}
				<DeadlinesError {deadlines} />
			{:else}
				<PartialNotice {deadlines} />
				{#if shown.length > 0}
					<DeadlineTimeline deadlines={shown} today={deadlines.today} />
				{:else if all.length > 0}
					<EmptyState icon={IconFunnelX} title={m.services_deadlines_filtered_none()}>
						{#snippet action()}
							<Button onclick={() => setKinds(new Set())}>{m.services_deadlines_show_all()}</Button>
						{/snippet}
					</EmptyState>
				{:else}
					<EmptyState
						size="page"
						icon={IconCalendarCheck}
						title={m.services_deadlines_none_title()}
						body={m.services_deadlines_none_body()}
					>
						{#snippet action()}
							<Button icon={IconMagnifyingGlass} href={resolve('services/exams/book')}>
								{m.services_deadlines_none_action()}
							</Button>
						{/snippet}
					</EmptyState>
				{/if}
				<StaleNotice {deadlines} />
			{/if}
		</DeadlineBoard>
	</Page>
</PullToRefresh>
