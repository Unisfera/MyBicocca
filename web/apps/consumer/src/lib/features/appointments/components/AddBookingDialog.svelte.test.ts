/* An appointment added by its code: where the student is once it has been found. */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { stubPage } from '#lib/testing/page.ts';

type Render = (anchor: unknown) => void;
const held = vi.hoisted(() => ({
	page: { url: new URL('https://app.test/appointments') },
	/** Where a navigation begun, and not over yet, goes. */
	navigating: { to: null as object | null },
	goto: vi.fn(async () => {}),
	toast: vi.fn(),
	fields: [] as { value: string }[],
	found: (() => {}) as (reservation: object) => void
}));
const nothing = vi.hoisted(() => () => ({ default: () => ({}) }));
vi.mock('$app/state', () => ({ page: held.page, navigating: held.navigating }));
vi.mock('$app/navigation', () => ({ goto: held.goto }));
vi.mock('$app/paths', () => ({ resolve: (path: string) => path }));
vi.mock('#lib/data/session.svelte.ts', () => ({
	session: { current: { account: { id: 'a', username: 'student@example.org' } } }
}));
vi.mock('#lib/data/query.svelte.ts', () => ({ cache: {} }));
vi.mock('#lib/data/errors.ts', () => ({ toDataError: (error: unknown) => error }));
vi.mock('#lib/data/errorMessage.ts', () => ({ errorMessage: String }));
vi.mock('#lib/ui/toast.svelte.ts', () => ({ toast: { show: held.toast } }));
vi.mock('#lib/ui/Dialog.svelte', () => ({
	default: (anchor: unknown, { children }: { children: Render }) => {
		children(anchor);
		return {};
	}
}));
vi.mock('#lib/ui/TextField.svelte', () => ({
	default: (_: unknown, props: { value: string }) => {
		held.fields.push(props);
		return {};
	}
}));
vi.mock('#lib/ui/Button.svelte', nothing);
vi.mock('#lib/ui/Banner.svelte', nothing);
vi.mock('../form.ts', () => ({ isEmail: () => true }));
vi.mock('../links.ts', () => ({ reservationHref: (code: string) => `/appointments/${code}` }));
vi.mock('../queries.ts', () => ({ servicesQuery: () => ({ key: '' }) }));
vi.mock('../reservations.ts', () => ({
	recoverReservation: () => new Promise<object>((done) => (held.found = done))
}));

let dom: ReturnType<typeof stubPage>;
let shown: object;

/** Asks for the booking; `meanwhile` comes before it is found. */
async function add(meanwhile = () => {}) {
	held.fields[0].value = 'ABC';
	flushSync();
	const form = document.querySelector('form')!;
	form.dispatchEvent(new dom.Event('submit', { cancelable: true }) as unknown as Event);
	meanwhile();
	held.found({ code: 'ABC' });
	await vi.waitFor(() => expect(held.toast).toHaveBeenCalledOnce());
	await Promise.resolve();
}

beforeEach(async () => {
	dom = stubPage();
	vi.clearAllMocks();
	held.fields.length = 0;
	held.navigating.to = null;
	held.page.url = new URL('https://app.test/appointments');
	const { default: AddBookingDialog } = await import('./AddBookingDialog.svelte');
	shown = mount(AddBookingDialog, { target: document.body, props: { open: true } });
	flushSync();
});
afterEach(async () => {
	await unmount(shown);
	vi.unstubAllGlobals();
});

it('opens the booking found', async () => {
	await add();
	expect(held.goto).toHaveBeenCalledExactlyOnceWith('/appointments/ABC');
});

it.each([
	['elsewhere', () => (held.page.url = new URL('https://app.test/calendar'))],
	['on the way elsewhere, a Back begun', () => (held.navigating.to = {})]
])('leaves alone who is %s by then, told that it was added', async (_, go) => {
	await add(() => void go());
	expect(held.goto).not.toHaveBeenCalled();
});
