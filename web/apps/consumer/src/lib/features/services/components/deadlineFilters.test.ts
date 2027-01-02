import { render } from 'svelte/server';
import { beforeEach, expect, it, vi } from 'vitest';
import type { DeadlinesQuery } from '../deadlines.svelte.ts';
import type { Deadline, DeadlineSource } from '../deadlines.ts';
import DeadlinesPage from './DeadlinesPage.svelte';
import ServicesOverview from './ServicesOverview.svelte';

const held = vi.hoisted(() => ({
	page: { url: new URL('https://app.test/services/deadlines'), state: {} },
	deadlines: {} as DeadlinesQuery
}));
/* It measures the top bar as it loads. */
vi.mock('#lib/ui/pageChrome.svelte.ts', () => ({ hasPageChrome: () => false }));
vi.mock('$app/state', () => ({ page: held.page, navigating: {} }));
vi.mock('../deadlines.svelte.ts', () => ({ useDeadlines: () => held.deadlines }));

const due = (source: DeadlineSource, days: number, title: string) =>
	({
		source,
		id: title,
		date: new Date(2026, 9, 27 + days),
		days,
		urgent: days <= 7,
		title,
		amount: 100,
		expired: false,
		installment: null,
		academicYear: null,
		invoiceId: days,
		key: { courseOfStudyId: 1, activityId: 1, callId: days },
		time: null,
		room: null
	}) as unknown as Deadline;

const fees = [due('fee', 2, 'Seconda rata'), due('fee', 20, 'Terza rata')];

function given(data: Deadline[] | undefined, more: Partial<DeadlinesQuery> = {}) {
	held.deadlines = {
		status: data ? 'success' : 'pending',
		data,
		complete: true,
		missing: [],
		failures: [],
		stale: false,
		refreshing: false,
		today: new Date(2026, 9, 27),
		...more
	} as DeadlinesQuery;
}

beforeEach(() => void (held.page.url = new URL('https://app.test/services/deadlines')));

const pages = {
	'the deadlines’ page': () => render(DeadlinesPage).body,
	'the services’ overview': () =>
		render(ServicesOverview, { props: { deadlines: held.deadlines } }).body
};

/** The chips of the row, the ones that are on with a star; undefined with no row. */
function chips(body: string): string[] | undefined {
	const row = /<div class="filters[^]*?<\/div>/.exec(body)?.[0];
	return row
		?.split('<button')
		.slice(1)
		.map((chip) => {
			const words = chip
				.replace(/^[^>]*>/, '')
				.replace(/<!--[^]*?-->/g, '')
				.replace(/<[^>]*>/g, ' ')
				.replace(/\s+/g, ' ')
				.trim();
			return chip.includes('aria-pressed="true"') ? `${words}*` : words;
		});
}

it('the overview’s way to all the deadlines keeps the filters, as its list is a preview', () => {
	const link = () =>
		/href="([^"]*services\/deadlines[^"]*)"/.exec(pages['the services’ overview']())?.[1];
	given(fees);
	expect(link()).toMatch(/services\/deadlines$/);
	held.page.url.searchParams.set('kind', 'fee');
	expect(link()).toMatch(/services\/deadlines\?kind=fee$/);
});

for (const [where, body] of Object.entries(pages)) {
	it(`${where} has the filters also with one kind of deadline`, () => {
		given(fees);
		expect(chips(body())).toEqual(['Tutte 2*', 'Tasse 2']);
	});

	it(`${where} has them while a source is missing or the data is old`, () => {
		given(fees, { complete: false, missing: ['bookings'] });
		expect(chips(body())).toEqual(['Tutte 2*', 'Tasse 2']);
		given(fees, { stale: true, updatedAt: 0 });
		expect(chips(body())).toEqual(['Tutte 2*', 'Tasse 2']);
	});

	it(`${where} lists and marks what the address asks for, and keeps every count`, () => {
		given([...fees, due('exam', 5, 'Basi di Dati')]);
		held.page.url.searchParams.set('kind', 'exam');
		const html = body();
		expect(chips(html)).toEqual(['Tutte 3', 'Tasse 2', 'Esami 1*']);
		expect(html).toContain('Basi di Dati');
		expect(html).not.toContain('Seconda rata');
		// One day marked on the month.
		expect(html.match(/<button[^>]*class="day/g)).toHaveLength(1);
	});

	it(`${where} says when nothing is of the kind asked for, with the way back`, () => {
		given(fees);
		held.page.url.searchParams.set('kind', 'exam');
		const html = body();
		expect(chips(html)).toEqual(['Tutte 2', 'Tasse 2', 'Esami 0*']);
		expect(html).toContain('Nessuna scadenza di questo tipo.');
		expect(html).toContain('Mostra tutte');
	});

	it(`${where} keeps the row’s place while loading, and has none without a deadline`, () => {
		given(undefined);
		expect(chips(body())).toEqual([]);
		given([]);
		expect(chips(body())).toBeUndefined();
	});
}
