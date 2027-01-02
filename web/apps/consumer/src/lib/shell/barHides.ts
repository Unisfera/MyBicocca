import { KEYBOARD_OCCLUSION_THRESHOLD_PX, onViewportChange, pinched } from '#lib/ui/viewport.ts';
import { ScrollTurn } from '#lib/ui/scrollTurn.ts';

/**
 * From here to the page's end the tab bar is there: the page keeps room for it there, empty without it.
 * More than Firefox on Android leaves out of a finger's reach with its bar in place (57 to 75 px, endInReach.ts).
 */
export const END_PX = 96;

/** It does not go for less than this of the page still to come: it would be back at once. */
export const WORTH_PX = 200;

/** How long after the last scroll event, or a finger's or a wheel's, a scroll still counts as theirs. */
export const THEIRS_MS = 500;

/** Marks a box that scrolls in the page's place (the calendar's hours), with the tab bar over it. */
const IN_ITS_PLACE = 'data-scrolls-page';

/** Where the page is scrolled to, and how far it can be, in px. */
export interface ScrolledTo {
	y: number;
	end: number;
}

/**
 * Whether the tab bar is aside. It goes as the page is read on and comes back as it is scrolled up, and is
 * there at the page's top and end, where the page is hardly longer than its window, and wherever the page
 * was brought by anything but a person's own scrolling (an anchor, a place come back to, the focus).
 */
export class BarHides {
	aside = false;
	#last: ScrolledTo;
	readonly #turn: ScrollTurn;

	constructor(at: ScrolledTo) {
		this.#last = BarHides.#within(at);
		this.#turn = new ScrollTurn(this.#last.y);
	}

	/** Pulled past its top or its end, as iOS lets a finger, it is at its top or its end. */
	static #within({ y, end }: ScrolledTo): ScrolledTo {
		const last = Math.max(0, end);
		return { y: Math.min(Math.max(0, y), last), end: last };
	}

	/** `enlarged`: with two fingers, the window is moved over the page. The bar may come back then, not go. */
	scrolled(to: ScrolledTo, byHand: boolean, enlarged = false): boolean {
		const { y, end } = BarHides.#within(to);
		const moved = y - this.#last.y;
		const grew = end - this.#last.end;
		this.#last = { y, end };
		// Something above came in or went, and the browser kept what is on the screen in its place.
		if (moved !== 0 && grew !== 0 && Math.abs(moved - grew) <= 1) this.#turn.from(y);
		else if (!byHand || this.#atAnEnd() || (enlarged && !this.aside)) return this.show();
		else {
			const down = this.#turn.to(y);
			this.aside = down && (this.aside || end - y >= WORTH_PX);
		}
		return this.aside;
	}

	#atAnEnd(): boolean {
		const { y, end } = this.#last;
		return y <= 0 || end - y <= END_PX;
	}

	/**
	 * The page changed without a scroll: it is at its normal size again, or what it holds is another. At its
	 * top or its end none may come any more to bring the bar back.
	 */
	settled(at: ScrolledTo): boolean {
		this.from(at);
		return this.#atAnEnd() ? this.show() : this.aside;
	}

	/** It is there, until the page is read on again. */
	show(): false {
		this.#turn.from(this.#last.y, false);
		return (this.aside = false);
	}

	/** The page is another, or is looked at another way: as it is, counted from there. */
	from(at: ScrolledTo): void {
		this.#last = BarHides.#within(at);
		this.#turn.from(this.#last.y);
	}
}

const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'End', 'Home', ' ']);

const scrolledTo = (box: Element): ScrolledTo =>
	box === document.documentElement
		? { y: window.scrollY, end: box.scrollHeight - window.innerHeight }
		: { y: box.scrollTop, end: box.scrollHeight - box.clientHeight };

/** What scrolled, where it is the page or a box in its place. */
function pageOf(target: EventTarget | null): Element | null {
	if (target === document) return document.documentElement;
	return target instanceof Element && target.hasAttribute(IN_ITS_PLACE) ? target : null;
}

/**
 * Tells `tell` whether the tab bar is to stand aside, whenever that changes, starting from there. It is
 * asked for by `show` where the page cannot tell by itself (another page opened).
 *
 * A screen reader's finger cannot be told from another on the web, as Android's own bars do, which then
 * stay: but it moves the page from one thing to the next by the browser, not by a person's scrolling, and
 * so the bar is there.
 */
export function followBarHides(tell: (aside: boolean) => void) {
	const root = document.documentElement;
	let box: Element = root;
	/*
	 * What scrolls may become shorter, or go: where the calendar's loading fails, its hours give way to a
	 * message, and nothing is left to scroll. Gone, it has no size and is at its top.
	 */
	let frame = 0;
	const looked = () => {
		if (told) say(bar.settled(scrolledTo(box)));
	};
	// On the next frame: the button unfolds with the bar, and sizes are being told here.
	const sizes = new ResizeObserver(() => {
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(looked);
	});
	const use = (from: Element) => {
		sizes.disconnect();
		box = from;
		sizes.observe(box);
		if (box.firstElementChild) sizes.observe(box.firstElementChild);
	};
	use(box);
	const bar = new BarHides(scrolledTo(box));
	let told = false;
	const say = (aside: boolean) => {
		if (aside !== told) tell((told = aside));
	};
	const show = () => say(bar.show());

	/** The page is scrolled by a person: their finger, its momentum, a wheel, a key, the scrollbar. */
	let theirs = false;
	let held = false;
	let quiet: ReturnType<typeof setTimeout> | undefined;
	const settle = () => {
		clearTimeout(quiet);
		quiet = setTimeout(() => (theirs &&= held), THEIRS_MS);
	};
	const scrolls = () => {
		theirs = true;
		settle();
	};
	/**
	 * Where the page and a box in its place stand as a person begins: either may be what they scroll, and a
	 * wheel takes it all the way in one step.
	 */
	let begun = new Map<Element, ScrolledTo>();
	const begins = () => {
		const inPlace = document.querySelectorAll(`[${IN_ITS_PLACE}]`);
		begun = new Map([root, ...inPlace].map((each) => [each, scrolledTo(each)]));
	};
	const byWheel = () => {
		begins();
		scrolls();
	};
	let drew = false;
	const down = () => {
		begins();
		held = true;
		drew = false;
	};
	const draws = () => {
		drew = true;
		scrolls();
	};
	/** A tap stops what the last finger set going: what scrolls after it is the page's own doing. */
	const up = (event: TouchEvent) => {
		held = event.touches.length > 0;
		theirs &&= drew;
		settle();
	};
	/** With a mouse, on the page's own scrollbar. */
	const pressed = (event: PointerEvent) => {
		if (event.pointerType === 'mouse') theirs = event.target === root;
	};
	const key = (event: KeyboardEvent) => {
		// Before the focus moves, so that it can move into the bar; and nothing it comes to is beside it.
		if (event.key === 'Tab') show();
		if (SCROLL_KEYS.has(event.key)) byWheel();
		else theirs = false;
	};
	let enlarged = false;
	const sized = () => {
		const was = enlarged;
		enlarged = pinched();
		if (was && !enlarged) say(bar.settled(scrolledTo(box)));
	};
	const scrolled = ({ target }: Event) => {
		const from = pageOf(target);
		if (!from) return;
		const to = scrolledTo(from);
		if (theirs) settle();
		if (from !== box) {
			use(from);
			bar.from(begun.get(from) ?? to);
		}
		say(bar.scrolled(to, theirs, (enlarged = pinched())));
	};
	const focused = ({ target }: FocusEvent) => {
		if (target instanceof Element && target.closest('[data-shell-tabbar]')) show();
	};

	/* By the height with the browser's own bars out, which does not change as they fold: that is no new window. */
	let width = window.innerWidth;
	let height = root.clientHeight;
	const resized = () => {
		const turned = window.innerWidth !== width;
		const grown = Math.abs(root.clientHeight - height) > KEYBOARD_OCCLUSION_THRESHOLD_PX;
		if (!turned && !grown) return;
		width = window.innerWidth;
		height = root.clientHeight;
		show();
	};

	/* A dialog takes the page away from under the finger: the bar is back before the page is. */
	const modal = new MutationObserver(() => root.hasAttribute('data-modal-open') && show());
	modal.observe(root, { attributeFilter: ['data-modal-open'] });

	const listening = { capture: true, passive: true };
	const heard = [
		['scroll', scrolled],
		['touchstart', down],
		['touchmove', draws],
		['touchend', up],
		['touchcancel', up],
		['wheel', byWheel],
		['pointerdown', pressed],
		['keydown', key],
		['focusin', focused]
	] as [string, EventListener][];
	for (const [type, run] of heard) document.addEventListener(type, run, listening);
	window.addEventListener('resize', resized);
	const stopSizes = onViewportChange(sized);
	return {
		/** What the last finger set going was on the page left: the place come back to is not its doing. */
		show: () => {
			theirs &&= held;
			show();
		},
		stop: () => {
			stopSizes();
			clearTimeout(quiet);
			modal.disconnect();
			sizes.disconnect();
			cancelAnimationFrame(frame);
			for (const [type, run] of heard) document.removeEventListener(type, run, listening);
			window.removeEventListener('resize', resized);
			say(false);
		}
	};
}
