/* The link to the library's bookings asked for by email: where the student is once it is sent. */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { stubPage } from '#lib/testing/page.ts';

type Render = (anchor: unknown) => void;
const held = vi.hoisted(() => ({
	page: { url: new URL('https://app.test/library/book?booked=yes') },
	/** Where a navigation begun, and not over yet, goes. */
	navigating: { to: null as object | null },
	goto: vi.fn(async () => {}),
	keepSentLink: vi.fn(),
	link: undefined as undefined | (() => Promise<void>),
	sent: (() => {}) as (uuid: string) => void
}));
const nothing = vi.hoisted(() => () => ({ default: () => ({}) }));
vi.mock('$app/state', () => ({ page: held.page, navigating: held.navigating }));
vi.mock('$app/navigation', () => ({ goto: held.goto }));
vi.mock('$app/paths', () => ({ resolve: (path: string) => path }));
vi.mock('#lib/data/session.svelte.ts', () => ({
	session: { current: { account: { id: 'a', username: 'student@example.org' } } }
}));
vi.mock('#lib/ui/Outcome.svelte', () => ({
	default: (anchor: unknown, { actions }: { actions: Render }) => {
		actions(anchor);
		return {};
	}
}));
vi.mock('#lib/ui/Button.svelte', () => ({
	default: (_: unknown, { onclick }: { onclick?: () => Promise<void> }) => {
		held.link ??= onclick;
		return {};
	}
}));
vi.mock('#lib/ui/Banner.svelte', nothing);
vi.mock('#lib/ui/Pieces.svelte', nothing);
vi.mock('../format.ts', () => ({ durationLabel: () => '', whenLong: () => '' }));
vi.mock('../links.ts', () => ({
	bookingsHref: () => '/library/bookings',
	homeHref: () => '/library',
	loginHref: () => '/library/login'
}));
vi.mock('../sentLink.ts', () => ({ keepSentLink: held.keepSentLink }));
vi.mock('../writes.ts', () => ({
	linkFailure: () => ({ title: '', body: '' }),
	requestLink: () => new Promise<string>((done) => (held.sent = done))
}));

let shown: object;

/** Asks for the link; `meanwhile` comes before it is sent. */
async function ask(meanwhile = () => {}) {
	const asked = held.link?.();
	meanwhile();
	held.sent('made-up');
	await asked;
}

beforeEach(async () => {
	stubPage();
	vi.clearAllMocks();
	held.link = undefined;
	held.navigating.to = null;
	held.page.url = new URL('https://app.test/library/book?booked=yes');
	const { default: AwaitingPanel } = await import('./AwaitingPanel.svelte');
	shown = mount(AwaitingPanel, {
		target: document.body,
		props: { booked: {}, outcome: { state: 'unconfirmed', email: 'student@example.org' } } as never
	});
	flushSync();
});
afterEach(async () => {
	await unmount(shown);
	vi.unstubAllGlobals();
});

it('goes on to the page that waits for the link', async () => {
	await ask();
	expect(held.goto).toHaveBeenCalledExactlyOnceWith('/library/login');
});

it.each([
	['elsewhere', () => (held.page.url = new URL('https://app.test/library'))],
	['at a step before', () => (held.page.url = new URL('https://app.test/library/book?seat=3'))],
	['on the way elsewhere, a Back begun', () => (held.navigating.to = {})]
])('leaves alone who is %s by then, and keeps the link for the page that asks', async (_, go) => {
	await ask(() => void go());
	expect(held.keepSentLink).toHaveBeenCalledOnce();
	expect(held.goto).not.toHaveBeenCalled();
});
