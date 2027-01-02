<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ResolvedPathname } from '$app/types';
	import IconArrowLeft from '~icons/ph/arrow-left';
	import IconButton from '#lib/ui/IconButton.svelte';
	import { compact } from '#lib/ui/media.ts';
	import { getPageChrome, hasPageChrome } from '#lib/ui/pageChrome.svelte.ts';
	import Pieces from '#lib/ui/Pieces.svelte';

	interface Props {
		title: string;
		subtitle?: string;
		/** The level above; the directory, at the top, has none. */
		back?: {
			href: ResolvedPathname;
			label: string;
			/** What the arrow alone is called, in the phone's sheet. */
			hint: string;
		};
		/** 2 where another level beside this one holds the page's h1. */
		level?: 1 | 2;
		/** Not in the phone's sheet, whose Back stands there. */
		leading?: Snippet;
		actions?: Snippet;
	}

	let { title, subtitle, back, level = 1, leading, actions }: Props = $props();

	/*
	 * In a panel that scrolls its name away the top bar takes it over, and the Back with it. In the phone's
	 * sheet both stay at its head, and the bar over the map is the same at every level.
	 */
	const chrome = hasPageChrome() ? getPageChrome() : undefined;
	const heading = chrome?.watchHeading(() => ({ title, back }));
	const inSheet = $derived(compact.current && !!back);
</script>

<header class={['header', { 'in-sheet': inSheet }]}>
	{#if back && inSheet}
		<!-- A finger that slips on it draws no sheet (MapSheet). -->
		<div class="arrow" data-no-drag>
			<IconButton icon={IconArrowLeft} label={back.hint} href={back.href} />
		</div>
	{:else if back}
		<a class="back" href={back.href}>
			<IconArrowLeft aria-hidden="true" />
			<span>{back.label}</span>
		</a>
	{/if}
	<div class="identity">
		{#if leading && !inSheet}{@render leading()}{/if}
		<div class="names">
			<svelte:element
				this={`h${level}`}
				class="title"
				tabindex="-1"
				{@attach back && level === 1 && !inSheet ? heading : undefined}>{title}</svelte:element
			>
			{#if subtitle}<p class="subtitle"><Pieces parts={subtitle} /></p>{/if}
		</div>
	</div>
	{#if actions}<div class="actions">{@render actions()}</div>{/if}
</header>

<style>
	.header {
		display: grid;
		gap: var(--sp-2);
	}

	.back {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		justify-self: start;
		max-inline-size: 100%;
		min-block-size: 32px;
		margin-inline-start: -8px;
		padding: 4px 10px 4px 8px;
		border-radius: var(--r-pill);
		color: var(--text-muted);
		font: var(--type-ui);
		text-decoration: none;
		touch-action: manipulation;
		transition: background-color var(--dur-fast) var(--ease-out);
	}

	.back span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.back :global(svg) {
		flex: none;
		inline-size: 16px;
		block-size: 16px;
	}

	@media (hover: hover) {
		.back:hover {
			background: var(--state-hover);
			color: var(--text);
			transition-duration: 0s;
		}
	}

	.back:active {
		background: var(--state-press);
	}

	.identity {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		min-inline-size: 0;
	}

	/* Mirrors PageHeader's title and subtitle type so the map's panel header reads like every other page's; keep the two in sync. */
	.names {
		display: grid;
		gap: 6px;
		min-inline-size: 0;
	}

	.title {
		font: var(--type-display-m);
		letter-spacing: var(--track-display-m);
		overflow-wrap: anywhere;
		text-wrap: balance;
		outline: none;
	}

	.subtitle {
		color: var(--text-muted);
		font-size: 1rem;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--sp-2);
		margin-block-start: var(--sp-1);
	}

	/* One row in the phone's sheet: Back, the name over its address or its building, and what to do. */
	.in-sheet {
		display: flex;
		align-items: flex-start;
	}

	/* The arrow itself stands near the edge of what is under it, not its button. */
	.arrow {
		flex: none;
		margin-inline-start: -10px;
	}

	.in-sheet .identity {
		flex: 1;
		min-block-size: var(--control-h);
	}

	.in-sheet .names {
		gap: 2px;
	}

	.in-sheet .title {
		font: var(--type-title-m);
		letter-spacing: var(--track-title-m);
		text-wrap: pretty;
	}

	.in-sheet .subtitle {
		font: var(--type-ui);
	}

	.in-sheet .actions {
		flex: none;
		margin-block-start: 0;
		margin-inline-start: auto;
	}

	/*
	 * Between two buttons doubled text broke a name in the middle of a word on the smallest phones, and a page
	 * zoomed to 200% has hardly a letter's room there: the name goes under them, as wide as the sheet.
	 */
	@media (width < 360px) {
		:global(html[data-large-text]) .in-sheet {
			flex-wrap: wrap;
		}

		:global(html[data-large-text]) .in-sheet .identity {
			flex-basis: 100%;
			order: 1;
		}
	}

	@media (width < 280px) {
		.in-sheet {
			flex-wrap: wrap;
		}

		.in-sheet .identity {
			flex-basis: 100%;
			order: 1;
		}
	}
</style>
