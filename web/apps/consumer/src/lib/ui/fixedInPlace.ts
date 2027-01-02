/** So much the page is longer for a moment, for it to scroll there and back. */
const STEP_PX = 2;

/**
 * On an opened foldable and a tablet Firefox lays a page out as for a computer and zooms it to a field typed
 * in. As the keyboard goes, the page becomes shorter, or fits its window again. Firefox takes the scrolled
 * page back to its new end, and at times goes on drawing what is fixed in the window where it was: after
 * CoffeecApp's sign-in a dialog showed 40 px lower than it was, and its X and "Annulla" took no finger
 * (Firefox 162 on Android 16, 7 of 19 times; 21 px where the page could still scroll by 19, 4 of 14). A
 * scroll past that end and back puts it right, but only before a finger has dragged the page: it is done
 * at once.
 *
 * Where Firefox draws, the page cannot tell. It goes by what comes before it: the page shows a part of its
 * width alone, it had been scrolled further than it can be now, and stands at its end. In Firefox on Android
 * only: no other browser has shown the fault.
 */
export function keepFixedInPlace(): () => void {
	const root = document.documentElement;
	if (!root.hasAttribute('data-firefox-android')) return () => {};
	let before = window.scrollY;
	let frame = 0;
	const back = (end: number) => {
		window.scrollTo({ top: end, behavior: 'instant' });
		// Drawn so first, then no longer than it is.
		frame = requestAnimationFrame(() => {
			frame = 0;
			root.style.minBlockSize = '';
			// Become shorter still meanwhile, it is taken back only now.
			before = end;
		});
	};
	const scrolled = () => {
		if (frame) return;
		const from = before;
		before = window.scrollY;
		const visible = window.visualViewport;
		if (from <= before || !visible || visible.width > root.clientWidth - 2) return;
		const end = Math.max(0, root.scrollHeight - window.innerHeight);
		if (from <= end + 1 || Math.abs(before - end) > 1) return;
		root.style.minBlockSize = `${window.innerHeight + end + STEP_PX}px`;
		window.scrollTo({ top: end + STEP_PX, behavior: 'instant' });
		frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => back(end))));
	};
	window.addEventListener('scroll', scrolled, { passive: true });
	return () => {
		window.removeEventListener('scroll', scrolled);
		cancelAnimationFrame(frame);
		root.style.minBlockSize = '';
	};
}
