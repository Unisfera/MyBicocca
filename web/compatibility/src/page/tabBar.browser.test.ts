// The app's tab bar aside (tabBar.ts): had back for a press of it and for the audit, and never an end of a page left unseen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sentence } from './findings.ts';
import { browser, call, inBrowsers, open } from './fixtures/inBrowsers.ts';

/** The bar out of the window, as after a finger's swipe; `back`: it comes as the page is scrolled up. */
const aside = (back: boolean) =>
	browser.execute((back) => {
		const html = document.documentElement;
		const bar = document.querySelector<HTMLElement>('[data-shell-tabbar]')!;
		const put = (away: boolean) => {
			html.toggleAttribute('data-tab-bar-aside', away);
			bar.style.cssText = away ? 'transform:translateY(100px);opacity:0;pointer-events:none' : '';
		};
		scrollTo(0, 40);
		let last = scrollY;
		requestAnimationFrame(() => requestAnimationFrame(() => {
			put(true);
			addEventListener('scroll', () => {
				if (back && scrollY < last) put(false);
				last = scrollY;
			});
		}));
	}, back);
const isAside = () => browser.waitUntil(async () => (await call('tabBarState')).aside);

inBrowsers(() => {
	test('a control of the tab bar that is aside is had back by a small scroll up, and then found', async () => {
		await open('ends');
		assert.deepEqual(await call('tabBarState'), { has: true, aside: false, inWindow: true });
		await aside(true);
		await isAside();
		assert.deepEqual(await call('tabBarState'), { has: true, aside: true, inWindow: false });
		const nav = { css: '[data-shell-tabbar] a' };
		assert.equal(await call('seek', nav), 'busy');
		await browser.waitUntil(async () => (await call('seek', nav)) === 'found');
		assert.equal((await call('tabBarState')).aside, false);
	});

	test('the audit has the bar back first, and sees what it covers of the end', async () => {
		await open('ends');
		await browser.execute(() => (document.querySelector('main')!.style.paddingBottom = '0'));
		await aside(true);
		await isAside();
		const found = (await call('audit')).map(sentence);
		assert.match(found.join(' | '), /The end of the page stays under the tab bar: li "Six"/);
	});

	test('a bar that does not come back is a fault', async () => {
		await open('ends');
		await aside(false);
		await isAside();
		await assert.rejects(call('audit'), /the tab bar to come back/);
	});
});
