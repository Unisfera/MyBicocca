import { beforeEach, expect, it, vi } from 'vitest';
import { glideWithTabBar } from './glideWithTabBar.ts';

// Node lays nothing out: where the bar stands is the test's, by what its style says.
vi.mock('./media.ts', () => ({ reducedMotion: { current: false } }));

let aside: boolean;
let told: () => void;
/** How far a glide under way is still from its end. */
let under: number;
let glides: { from: string; duration: number }[];

beforeEach(() => {
	aside = false;
	under = 0;
	glides = [];
	vi.stubGlobal('document', { documentElement: { hasAttribute: () => aside } });
	vi.stubGlobal(
		'MutationObserver',
		class {
			constructor(run: () => void) {
				told = run;
			}
			observe() {}
			disconnect() {}
		}
	);
	vi.stubGlobal(
		'DOMMatrix',
		class {
			m42 = under;
		}
	);
	return () => vi.unstubAllGlobals();
});

/** A bar that sticks over the tab bar, or with `own` stands that far up, in its own place in the page. */
function bar({ own = Infinity, position = 'sticky', held = '' } = {}) {
	const style = {
		position: held,
		insetBlockEnd: '',
		removeProperty: () => (style.insetBlockEnd = '')
	};
	const element = {
		style,
		getBoundingClientRect: () => {
			const low = style.insetBlockEnd ? style.insetBlockEnd !== 'var(--bar-end)' : aside;
			return { top: Math.min(own, low ? 774 : 700) };
		},
		animate: ({ transform }: { transform: string[] }, { duration }: { duration: number }) => {
			glides.push({ from: transform[0], duration });
			return { cancel() {} };
		}
	};
	vi.stubGlobal('getComputedStyle', () => ({
		position,
		transform: 'none',
		getPropertyValue: (name: string) =>
			({ '--tabbar-goes': '240ms', '--tabbar-comes': '.3s' })[name] ?? 'ease'
	}));
	glideWithTabBar(element as unknown as HTMLElement);
	return (to: boolean) => {
		aside = to;
		told();
	};
}

it('glides from where it stood, and turned round on its way from where it is', () => {
	const turn = bar();
	turn(true);
	under = -30;
	turn(false);
	expect(glides).toEqual([
		{ from: 'translateY(-74px)', duration: 240 },
		{ from: 'translateY(44px)', duration: 300 }
	]);
});

it('stays in its own place at the end of its page, and goes only as far as there', () => {
	bar({ own: 650 })(true);
	expect(glides).toEqual([]);
	bar({ own: 720 })(true);
	expect(glides).toEqual([{ from: 'translateY(-20px)', duration: 240 }]);
});

it('leaves a bar alone that is let go of, or that something else holds', () => {
	bar({ position: 'relative' })(true);
	bar({ held: 'static' })(true);
	expect(glides).toEqual([]);
});
