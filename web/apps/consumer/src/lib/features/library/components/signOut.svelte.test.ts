/* Signed out of the library's account: where the student is, as the account takes its time to go. */
import { mount, unmount } from 'svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { stubPage } from '#lib/testing/page.ts';

const held = vi.hoisted(() => ({
	page: { url: new URL('https://app.test/library') },
	/** Where a navigation begun, and not over yet, goes. */
	navigating: { to: null as object | null },
	confirm: async () => {},
	leave: vi.fn(async () => {}),
	forgotten: () => {}
}));
const nothing = vi.hoisted(() => () => ({ default: () => ({}) }));
vi.mock('$app/state', () => ({ page: held.page, navigating: held.navigating }));
vi.mock('$app/paths', () => ({ resolve: (path: string) => path }));
vi.mock('#lib/data/session.svelte.ts', () => ({ session: { current: { account: { id: 'a' } } } }));
vi.mock('#lib/ui/leavePage.ts', () => ({ pageLeaver: () => held.leave }));
vi.mock('#lib/ui/ConfirmDialog.svelte', () => ({
	default: (_: unknown, { onconfirm }: { onconfirm: () => Promise<void> }) => {
		held.confirm = onconfirm;
		return {};
	}
}));
vi.mock('#lib/ui/Menu.svelte', nothing);
vi.mock('#lib/ui/Button.svelte', nothing);
vi.mock('#lib/ui/IconButton.svelte', nothing);
vi.mock('#lib/ui/Page.svelte', nothing);
vi.mock('#lib/ui/PageHeader.svelte', nothing);
vi.mock('./LinkUnanswered.svelte', nothing);
vi.mock('../links.ts', () => ({
	homeHref: () => '/library',
	accountHref: () => '/library/account',
	cancelHref: () => '/library/cancel',
	loginHref: () => '/library/login'
}));
vi.mock('../account.svelte.ts', () => ({
	libraryLinks: {
		of: () => ({ auth: {}, email: 'student@example.org' }),
		unlink: () => new Promise<void>((done) => (held.forgotten = done))
	}
}));

const parts = {
	menu: () => import('./LibraryMenu.svelte'),
	account: () => import('./AccountPage.svelte')
};
let shown: object;
const goTo = (path: string) => {
	held.page.url = new URL(path, 'https://app.test');
};

/** Signs out from a page; `meanwhile` comes before the account is forgotten. */
async function signOut(part: keyof typeof parts, from: string, meanwhile = () => {}) {
	goTo(from);
	const { default: Part } = await parts[part]();
	shown = mount(Part as never, {
		target: document.body,
		props: { link: { auth: {}, email: 'student@example.org' } } as never
	});
	const done = held.confirm();
	meanwhile();
	held.forgotten();
	await done;
}

beforeEach(() => {
	stubPage();
	held.leave.mockClear();
	held.navigating.to = null;
});
afterEach(async () => {
	await unmount(shown);
	vi.unstubAllGlobals();
});

it.each([
	['menu', '/library/bookings'],
	['account', '/library/account']
] as const)('goes to the library’s home from the %s at %s', async (part, from) => {
	await signOut(part, from);
	expect(held.leave).toHaveBeenCalledExactlyOnceWith('/library');
});

it('stays at the home it was asked from', async () => {
	await signOut('menu', '/library');
	expect(held.leave).not.toHaveBeenCalled();
});

it.each([
	['menu', '/library'],
	['menu', '/library/bookings'],
	['account', '/library/account']
] as const)('leaves alone who went elsewhere meanwhile, from the %s at %s', async (part, from) => {
	await signOut(part, from, () => goTo('/library/libraries'));
	expect(held.leave).not.toHaveBeenCalled();
});

it.each([
	['menu', '/library/bookings'],
	['account', '/library/account']
] as const)(
	'leaves alone who is on the way, a Back begun, from the %s at %s',
	async (part, from) => {
		await signOut(part, from, () => (held.navigating.to = {}));
		expect(held.leave).not.toHaveBeenCalled();
	}
);
