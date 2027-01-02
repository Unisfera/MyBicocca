import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOWN_PX, UP_PX } from '#lib/ui/scrollTurn.ts';
import { BarHides, END_PX, followBarHides, THEIRS_MS, WORTH_PX } from './barHides.ts';

// The parser's library loads here: on a busy PC that took longer than a hook may.
new DOMParser().parseFromString('<body></body>', 'text/html');

/** The part of the page on screen changed, as viewport.ts tells it. */
const viewportNews = vi.hoisted(() => new Set<() => void>());
vi.mock('#lib/ui/viewport.ts', async (original) => ({
	...(await original<typeof import('#lib/ui/viewport.ts')>()),
	onViewportChange: (listener: () => void) => {
		viewportNews.add(listener);
		return () => viewportNews.delete(listener);
	}
}));

/** A page 2000 px longer than its window, scrolled by hand from `y` by each step in turn. */
function read(y: number, ...steps: number[]) {
	const bar = new BarHides({ y, end: 2000 });
	return steps.map((step) => bar.scrolled({ y: (y += step), end: 2000 }, true));
}

describe('BarHides', () => {
	it('goes after a clear scroll down, however slow, and not before', () => {
		expect(read(300, DOWN_PX - 1, 1, 1)).toEqual([false, true, true]);
		expect(read(0, ...Array<number>(DOWN_PX).fill(1)).lastIndexOf(false)).toBe(DOWN_PX - 2);
	});

	it('comes back after a smaller one up, counted from the lowest place', () => {
		expect(read(300, 200, 1 - UP_PX, -1)).toEqual([true, true, false]);
		expect(read(300, 200, 50, 1 - UP_PX, 5, -5)).toEqual([true, true, true, true, true]);
	});

	it('keeps still under a finger that is not held still', () => {
		expect(read(300, 8, -8, 9, -9, 8)).toEqual([false, false, false, false, false]);
	});

	it('is there at the top, and where iOS lets a page be pulled past it', () => {
		const bar = new BarHides({ y: 0, end: 2000 });
		expect(bar.scrolled({ y: 100, end: 2000 }, true)).toBe(true);
		for (const y of [0, -80, -30, 0]) expect(bar.scrolled({ y, end: 2000 }, true)).toBe(false);
		// The way back from there is no scroll down.
		expect(bar.scrolled({ y: DOWN_PX - 1, end: 2000 }, true)).toBe(false);
	});

	it("is there at the page's end, also as the page springs back from past it", () => {
		const bar = new BarHides({ y: 1000, end: 2000 });
		expect(bar.scrolled({ y: 1500, end: 2000 }, true)).toBe(true);
		for (const y of [2000 - END_PX, 2000, 2070, 2030, 2000])
			expect(bar.scrolled({ y, end: 2000 }, true)).toBe(false);
	});

	it('does not go for a few px more of a page', () => {
		const bar = new BarHides({ y: 0, end: WORTH_PX });
		expect(bar.scrolled({ y: 60, end: WORTH_PX }, true)).toBe(false);
		expect(read(2000 - WORTH_PX - DOWN_PX, DOWN_PX + 1)).toEqual([false]);
		// Aside already, it stays so until the end is near.
		expect(read(1000, 2000 - WORTH_PX - 1000 - 1, 50)).toEqual([true, true]);
	});

	it('goes once more of the page has come, as in a list that loads as it is read', () => {
		const bar = new BarHides({ y: 0, end: 150 });
		expect(bar.scrolled({ y: 50, end: 150 }, true)).toBe(false);
		expect(bar.scrolled({ y: 52, end: 1500 }, true)).toBe(true);
	});

	it('is there wherever the page was brought by a script, and goes again from there', () => {
		const bar = new BarHides({ y: 0, end: 2000 });
		expect(bar.scrolled({ y: 700, end: 2000 }, false)).toBe(false);
		expect(bar.scrolled({ y: 705, end: 2000 }, true)).toBe(false);
		expect(bar.scrolled({ y: 700 + DOWN_PX, end: 2000 }, true)).toBe(true);
		expect(bar.scrolled({ y: 1200, end: 2000 }, false)).toBe(false);
	});

	it('stays as it is where something above came in, and the browser kept what is in sight', () => {
		const bar = new BarHides({ y: 300, end: 2000 });
		bar.scrolled({ y: 400, end: 2000 }, true);
		expect(bar.scrolled({ y: 150, end: 1750 }, false)).toBe(true);
		expect(bar.scrolled({ y: 550, end: 2150 }, true)).toBe(true);
		expect(bar.scrolled({ y: 550 - UP_PX, end: 2150 }, true)).toBe(false);
	});

	it('comes back in an enlarged page too, and does not go there', () => {
		const at = (y: number) => ({ y, end: 2000 });
		for (const back of [800 - UP_PX, 0, 2000 - END_PX]) {
			const bar = new BarHides(at(300));
			expect(bar.scrolled(at(800), true)).toBe(true);
			expect(bar.scrolled(at(810), true, true)).toBe(true);
			expect(bar.scrolled(at(back), true, true)).toBe(false);
		}
		const bar = new BarHides(at(300));
		expect(bar.scrolled(at(800), true, true)).toBe(false);
		// Back at its normal size, what was read enlarged is not counted.
		expect(bar.scrolled(at(800 + DOWN_PX - 1), true)).toBe(false);
		expect(bar.scrolled(at(800 + DOWN_PX), true)).toBe(true);
	});
});

describe('followBarHides', () => {
	const size = { height: 800, innerHeight: 800, innerWidth: 390 };
	let y: number;
	let told: boolean[];
	let follow: ReturnType<typeof followBarHides>;
	let heard: Map<string, (event: object) => void>;
	let modal: () => void;
	let sized: () => void;
	let watched: Element[];
	let windowHeard: () => void;

	beforeEach(() => {
		vi.useFakeTimers();
		y = 0;
		told = [];
		heard = new Map();
		Object.assign(size, { height: 800, innerHeight: 800, innerWidth: 390 });
		const page = new DOMParser().parseFromString(
			'<body><nav data-shell-tabbar><a>Map</a></nav><div data-scrolls-page></div><ul></ul></body>',
			'text/html'
		);
		const root = page.documentElement;
		Object.defineProperties(root, {
			clientHeight: { get: () => size.height },
			scrollHeight: { value: 4000 }
		});
		page.addEventListener = ((type: string, run: (event: object) => void) =>
			heard.set(type, run)) as unknown as typeof page.addEventListener;
		vi.stubGlobal('document', page);
		vi.stubGlobal(
			'Element',
			class {
				static [Symbol.hasInstance] = (of: { closest?: unknown }) => !!of?.closest;
			}
		);
		vi.stubGlobal('window', {
			get scrollY() {
				return y;
			},
			get innerHeight() {
				return size.innerHeight;
			},
			get innerWidth() {
				return size.innerWidth;
			},
			addEventListener: (_: string, run: () => void) => (windowHeard = run),
			removeEventListener: () => {}
		});
		vi.stubGlobal(
			'MutationObserver',
			class {
				constructor(run: () => void) {
					modal = run;
				}
				observe() {}
				disconnect() {}
			}
		);
		vi.stubGlobal('requestAnimationFrame', (run: () => void) => (run(), 1));
		vi.stubGlobal('cancelAnimationFrame', () => {});
		watched = [];
		vi.stubGlobal(
			'ResizeObserver',
			class {
				constructor(run: () => void) {
					sized = run;
				}
				observe(element: Element) {
					watched.push(element);
				}
				disconnect() {
					watched = [];
				}
			}
		);
		follow = followBarHides((aside) => told.push(aside));
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	const tell = (type: string, event: object = {}) => heard.get(type)!(event);
	const scrollTo = (to: number) => {
		y = to;
		tell('scroll', { target: document });
	};
	const finger = () => {
		tell('touchstart', { touches: [{}] });
		tell('touchmove', { touches: [{}] });
	};
	const lift = () => tell('touchend', { touches: [] });
	const away = () => {
		finger();
		scrollTo(400);
		lift();
		expect(told).toEqual([true]);
	};

	it("follows a finger and what it set going, and not a tap's own scroll", () => {
		finger();
		scrollTo(200);
		lift();
		for (let more = 1; more < 9; more++) {
			vi.advanceTimersByTime(100);
			scrollTo(200 + more * 100);
		}
		expect(told).toEqual([true]);
		tell('touchstart', { touches: [{}] });
		lift();
		scrollTo(1900);
		expect(told).toEqual([true, false]);
	});

	it('stays aside as a second finger comes down on a page still moving', () => {
		away();
		tell('touchstart', { touches: [{}] });
		scrollTo(420);
		tell('touchmove', { touches: [{}] });
		scrollTo(460);
		expect(told).toEqual([true]);
	});

	it('is there after a scroll of the page itself, once the last of a person is over', () => {
		away();
		vi.advanceTimersByTime(THEIRS_MS + 1);
		scrollTo(900);
		expect(told).toEqual([true, false]);
	});

	it('follows a wheel and the keys that scroll', () => {
		tell('wheel');
		scrollTo(200);
		tell('keydown', { key: 'PageUp' });
		scrollTo(100);
		expect(told).toEqual([true, false]);
	});

	it('comes back before Tab moves the focus, and as the focus comes into it', () => {
		away();
		tell('keydown', { key: 'Tab' });
		expect(told).toEqual([true, false]);
		finger();
		scrollTo(900);
		tell('focusin', { target: document.querySelector('nav a') });
		expect(told).toEqual([true, false, true, false]);
	});

	it('is back at the top or the end as an enlarged page is at its normal size again, and only there', () => {
		const pinch = (on: boolean) => {
			document.documentElement.toggleAttribute('data-pinched', on);
			viewportNews.forEach((news) => news());
		};
		away();
		pinch(true);
		pinch(false);
		expect(told).toEqual([true]);
		pinch(true);
		// No scroll event tells of it.
		y = 0;
		expect(told).toEqual([true]);
		pinch(false);
		expect(told).toEqual([true, false]);
	});

	it('is there on a page come back to right after a fling, and goes with the next finger', () => {
		away();
		follow.show();
		scrollTo(753);
		expect(told).toEqual([true, false]);
		finger();
		scrollTo(900);
		expect(told).toEqual([true, false, true]);
	});

	it('comes back as a dialog opens', () => {
		away();
		modal();
		expect(told).toEqual([true]);
		document.documentElement.setAttribute('data-modal-open', '');
		modal();
		expect(told).toEqual([true, false]);
	});

	it("comes back in a window that turns or grows, not as the browser's own bar folds", () => {
		away();
		size.innerHeight = 856;
		windowHeard();
		expect(told).toEqual([true]);
		size.height = 1000;
		windowHeard();
		expect(told).toEqual([true, false]);
		finger();
		scrollTo(900);
		size.innerWidth = 800;
		windowHeard();
		expect(told).toEqual([true, false, true, false]);
	});

	it('hears a box that scrolls in the place of the page, and no other', () => {
		const at = (box: Element, scrollTop: number) => {
			Object.assign(box, { scrollTop });
			tell('scroll', { target: box });
		};
		for (const box of document.querySelectorAll('div, ul'))
			Object.defineProperties(box, { scrollHeight: { value: 1500 }, clientHeight: { value: 600 } });
		finger();
		at(document.querySelector('ul')!, 0);
		at(document.querySelector('ul')!, 300);
		expect(told).toEqual([]);
		// Where it opens counts for nothing, and a wheel's one step from there does.
		const hours = Object.assign(document.querySelector('div')!, { scrollTop: 300 });
		tell('wheel');
		at(hours, 310);
		expect(told).toEqual([]);
		at(hours, 400);
		expect(told).toEqual([true]);
	});

	it('comes back as the box that scrolled goes, or has no more to scroll', () => {
		const hours = Object.assign(document.querySelector('div')!, { scrollTop: 300 });
		const size = { scrollHeight: 1500, clientHeight: 600 };
		for (const name of ['scrollHeight', 'clientHeight'] as const)
			Object.defineProperty(hours, name, { get: () => size[name] });
		const read = () => {
			finger();
			hours.scrollTop = 400;
			tell('scroll', { target: hours });
			lift();
		};
		read();
		expect(watched).toContain(hours);
		size.scrollHeight = 1400;
		sized();
		expect(told).toEqual([true]);
		// Taken from the page, it has no size.
		Object.assign(size, { scrollHeight: 0, clientHeight: 0 });
		hours.scrollTop = 0;
		sized();
		expect(told).toEqual([true, false]);
		// And there already, a change of size says nothing.
		sized();
		expect(told).toEqual([true, false]);
	});

	it('is there on another page, and once it is no longer followed', () => {
		away();
		follow.show();
		expect(told).toEqual([true, false]);
		finger();
		scrollTo(900);
		follow.stop();
		expect(told).toEqual([true, false, true, false]);
	});
});
