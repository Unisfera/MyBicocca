// The app's tab bar on phones, which goes aside while a page is read on and comes back as it is scrolled up
// (consumer's lib/shell/barHides.ts). What a check or a press needs of it: to have it back, as a person does.
import { scrollWindow, shown, still, styleOf, until } from './dom.ts';

const BAR = '[data-shell-tabbar]';

const isAside = () => document.documentElement.hasAttribute('data-tab-bar-aside');

/** The bar, there or aside. */
export const tabBar = () =>
	[...document.querySelectorAll<HTMLElement>(BAR)].find((e) => shown(e) || (isAside() && styleOf(e).display !== 'none'));

/** Where it starts in the window, aside too: as it will stand over the page's end. */
export const tabBarTop = (bar: HTMLElement) => (isAside() ? bar.offsetTop : bar.getBoundingClientRect().top);

/** A person's small scroll up: of the page, or of the box that scrolls in its place (the calendar's hours). */
function scrollUp() {
	scrollWindow({ top: Math.max(0, scrollY - 24) });
	for (const box of document.querySelectorAll('[data-scrolls-page]')) box.scrollTop -= 24;
}

/** Scrolls a little up where the bar is aside, and waits for it to be back and at rest; one that stays away is a fault. */
export async function tabBarBack(): Promise<void> {
	if (!isAside()) return;
	scrollUp();
	await until(() => !isAside(), 'the tab bar to come back as the page is scrolled up', 3000);
	await still();
}

/** Whether a control sought is in the bar and the bar on its way there: a scroll up has it come. */
export function tabBarComes(css: string): boolean {
	const bar = document.querySelector(BAR);
	if (!bar || ![...document.querySelectorAll(css)].some((e) => bar.contains(e))) return false;
	if (isAside()) scrollUp();
	else if (!bar.getAnimations?.().some((a) => a.playState === 'running')) return false;
	return true;
}

/** Whether the page has the bar, whether it is aside, and whether any of it is still in the window then. */
export function tabBarState(): { has: boolean; aside: boolean; inWindow: boolean } {
	const bar = tabBar();
	const at = bar?.getBoundingClientRect();
	return { has: !!bar, aside: isAside(), inWindow: !!at && at.top < innerHeight && at.bottom > 0 };
}
