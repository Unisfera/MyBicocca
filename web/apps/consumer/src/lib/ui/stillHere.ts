import { navigating, page } from '$app/state';

/**
 * For an action that waits (for the network, for what it saves) and then opens another page. Asked
 * before the wait, it gives whether the student is still on this page, with nowhere else on the way:
 * who pressed Back or a link meanwhile would be pulled along, or sent back twice, as the address
 * changes only once a navigation is over. A dialog that cannot be dismissed does not hold them. The
 * query counts as well: all the steps of a library's booking have one path.
 */
export function stillHere(): () => boolean {
	const address = () => page.url.pathname + page.url.search;
	const from = address();
	return () => navigating.to === null && address() === from;
}
