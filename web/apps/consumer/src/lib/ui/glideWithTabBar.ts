import type { Attachment } from 'svelte/attachments';
import { reducedMotion } from './media.ts';
import { onTabBarAside } from './shellBars.ts';

const ms = (time: string) => parseFloat(time) * (/\dms$/.test(time) ? 1 : 1000);

/**
 * For a bar that sticks over the phone's tab bar (ActionBar): as that goes or comes back, the bar's style
 * gives it its new place at once, and from the old one it glides there with the tab bar. By a transform
 * from what is measured, not a fixed way down: at the end of its page it stands in its own place, and stays.
 */
export const glideWithTabBar: Attachment<HTMLElement> = (bar) => {
	let glide: Animation | undefined;
	const move = (aside: boolean) => {
		// One that stands in the page keeps its place, and one whose place is written in its style is
		// held by something else (underThumb).
		if (reducedMotion.current || bar.style.position) return;
		if (getComputedStyle(bar).position !== 'sticky') return;
		// Turned round on its way, it goes on from where it is.
		const under = glide ? new DOMMatrix(getComputedStyle(bar).transform).m42 : 0;
		glide?.cancel();
		const top = () => bar.getBoundingClientRect().top;
		const now = top();
		bar.style.insetBlockEnd = aside
			? 'var(--bar-end)'
			: 'calc(var(--bar-end) - var(--tabbar-freed))';
		const by = top() + under - now;
		bar.style.removeProperty('inset-block-end');
		if (Math.abs(by) < 1) return;
		const style = getComputedStyle(bar);
		glide = bar.animate(
			{ transform: [`translateY(${by}px)`, 'none'] },
			{
				duration: ms(style.getPropertyValue(aside ? '--tabbar-goes' : '--tabbar-comes').trim()),
				easing: style.getPropertyValue('--spring-standard').trim()
			}
		);
		glide.onfinish = () => (glide = undefined);
	};
	const stop = onTabBarAside(move);
	return () => {
		stop();
		glide?.cancel();
	};
};
