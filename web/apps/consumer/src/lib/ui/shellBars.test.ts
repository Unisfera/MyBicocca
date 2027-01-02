import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { barsCover } from './shellBars.ts';

// A window 800 px high, its bars laid out by hand: the top bar 56 px, the tab bar from 726 to 790.
let aside: boolean;

beforeEach(() => {
	aside = false;
	vi.stubGlobal('window', { innerHeight: 800, scrollY: 0 });
	const box = (top: number, bottom: number) => ({ top, bottom, height: bottom - top });
	const bars: Record<string, object> = {
		'[data-shell-topbar]': { getBoundingClientRect: () => box(0, 56) },
		'[data-shell-tabbar]': {
			offsetTop: 726,
			getBoundingClientRect: () => (aside ? box(824, 888) : box(726, 790))
		}
	};
	vi.stubGlobal('document', {
		documentElement: { hasAttribute: (name: string) => aside && name === 'data-tab-bar-aside' },
		querySelector: (css: string) => bars[css]
	});
});

afterEach(() => vi.unstubAllGlobals());

it('counts a tab bar that stands aside as if it were there, for what is pinned by the room left', () => {
	expect(barsCover()).toBe(56 + 74);
	aside = true;
	expect(barsCover()).toBe(56 + 74);
});
