/** So far down the page in one go, and the reader is reading on. */
export const DOWN_PX = 24;

/**
 * So far back up, and they are looking for something: less than down, for what comes back is wanted at
 * once, and more than a finger that is not held still.
 */
export const UP_PX = 10;

/**
 * Which way a page is being read, from where it is scrolled to. Counted from where it last turned, not
 * from one event to the next: a slow finger gives one pixel at a time.
 */
export class ScrollTurn {
	/** Reading on, down the page. */
	down = false;
	/** The furthest place since it last turned. */
	#from: number;

	constructor(y: number) {
		this.#from = y;
	}

	/** The page is at `y` now; whether it is being read on. */
	to(y: number): boolean {
		this.#from = this.down ? Math.max(this.#from, y) : Math.min(this.#from, y);
		if (this.down ? this.#from - y >= UP_PX : y - this.#from >= DOWN_PX) {
			this.down = !this.down;
			this.#from = y;
		}
		return this.down;
	}

	/** Counts from here again, as it is or, with `down`, as it is to be. */
	from(y: number, down = this.down): void {
		this.#from = y;
		this.down = down;
	}
}
