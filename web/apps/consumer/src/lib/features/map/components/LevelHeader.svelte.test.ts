import { createRawSnippet, flushSync, mount, unmount, type ComponentProps } from 'svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { stubPage } from '#lib/testing/page.ts';
import type LevelHeader from './LevelHeader.svelte';

const media = vi.hoisted(() => ({ compact: { current: true } }));
const named = vi.hoisted(() => vi.fn());
vi.mock('#lib/ui/media.ts', () => media);
vi.mock('#lib/ui/tooltip.svelte.ts', () => ({ tooltip: () => () => {} }));
vi.mock('#lib/ui/pageChrome.svelte.ts', () => ({
	hasPageChrome: () => true,
	getPageChrome: () => ({ watchHeading: (content: () => object) => () => named(content()) })
}));

const back = { href: '/map', label: 'Edifici', hint: 'Torna agli edifici' };
let page: Document;
let header: object;

async function open(phone: boolean, more: object = { back }) {
	media.compact.current = phone;
	const { default: Header } = await import('./LevelHeader.svelte');
	header = mount(Header, {
		target: page.body,
		props: {
			title: 'U1 – Atlas',
			subtitle: 'Piazza della Scienza 1, Milano',
			leading: createRawSnippet(() => ({ render: () => '<i class="badge">U1</i>' })),
			...more
		} as unknown as ComponentProps<typeof LevelHeader>
	});
	flushSync();
}

beforeEach(() => {
	page = stubPage().document as unknown as Document;
	named.mockClear();
});
afterEach(async () => {
	await unmount(header);
	vi.unstubAllGlobals();
});

it("has Back, as an arrow with a name, and the title at the head of the phone's sheet, none of them in the top bar", async () => {
	await open(true);
	const [arrow, ...others] = page.querySelectorAll('a');
	expect(others).toEqual([]);
	expect(arrow.getAttribute('href')).toBe('/map');
	expect(arrow.getAttribute('aria-label')).toBe('Torna agli edifici');
	expect(arrow.textContent.trim()).toBe('');
	expect(arrow.closest('[data-no-drag]')).not.toBeNull();
	expect([...page.querySelectorAll('h1')].map((h) => h.textContent)).toEqual(['U1 – Atlas']);
	expect(page.querySelector('.badge')).toBeNull();
	expect(named).not.toHaveBeenCalled();
});

it('says in words where Back goes in a panel, whose name the top bar takes over', async () => {
	await open(false);
	const [link] = page.querySelectorAll('a');
	expect(link.textContent.trim()).toBe('Edifici');
	expect(page.querySelector('[data-no-drag]')).toBeNull();
	expect(page.querySelector('.badge')).not.toBeNull();
	expect(named).toHaveBeenCalledWith({ title: 'U1 – Atlas', back });
});

it('has no Back at the first level', async () => {
	await open(true, {});
	expect(page.querySelector('a')).toBeNull();
	expect(named).not.toHaveBeenCalled();
});
