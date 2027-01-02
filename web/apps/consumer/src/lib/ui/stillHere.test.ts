import { beforeEach, expect, it, vi } from 'vitest';
import { stillHere } from './stillHere.ts';

const app = vi.hoisted(() => ({
	page: { url: new URL('https://app.test/') },
	navigating: { to: null as object | null }
}));
vi.mock('$app/state', () => app);

const goTo = (path: string) => {
	app.page.url = new URL(path, 'https://app.test');
};

beforeEach(() => {
	goTo('/library/bookings');
	app.navigating.to = null;
});

it('holds on the page it was asked on, a part of it in view or not', () => {
	const here = stillHere();
	expect(here()).toBe(true);
	goTo('/library/bookings#past');
	expect(here()).toBe(true);
});

it.each(['/library', '/library/bookings?step=seat'])('does not once it is %s', (path) => {
	const here = stillHere();
	goTo(path);
	expect(here()).toBe(false);
});

it('does not while another page is on the way, whose address is not shown yet', () => {
	const here = stillHere();
	app.navigating.to = {};
	expect(here()).toBe(false);
	// Called off: still here.
	app.navigating.to = null;
	expect(here()).toBe(true);
});
