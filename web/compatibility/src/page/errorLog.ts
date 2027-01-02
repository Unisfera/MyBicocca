// What of a page load goes wrong, told to the site and kept for the report (setup.ts).
import { ERROR_PATH, type ErrorReport, NO_SOURCE } from './options.ts';

export const now = () => Math.round(performance.now());

/** A message and a stack from anything thrown or logged. */
function explain(value: unknown): { message: string; stack?: string } {
	if (value instanceof Error || (value && typeof value === 'object' && 'message' in value)) {
		const error = value as Error;
		return { message: `${error.name ?? 'Error'}: ${error.message}`, stack: error.stack };
	}
	if (typeof value === 'string') return { message: value };
	try {
		return { message: JSON.stringify(value) ?? String(value) };
	} catch {
		return { message: String(value) };
	}
}

/** Sends one report. A beacon outlives the page; where it is refused, fetch with keepalive. */
export function report(kind: ErrorReport['kind'], message: string, stack?: string, at = now()) {
	const body: ErrorReport = {
		kind,
		page: location.pathname + location.search,
		message: message.slice(0, 2000),
		at
	};
	// Not `Date`, which a scenario may have set (`clock`).
	if (performance.timeOrigin) body.thrown = Math.round(performance.timeOrigin + at);
	if (stack) body.stack = stack.slice(0, 4000);
	const generation = window.__ciSetup?.generation;
	if (typeof generation === 'number') body.generation = generation;
	const text = JSON.stringify(body);
	try {
		if (navigator.sendBeacon?.(ERROR_PATH, text)) return;
	} catch {
		// Refused (too large, or no beacons here): fetch below.
	}
	fetch(ERROR_PATH, { method: 'POST', body: text, keepalive: true }).catch(() => {});
}

/** Notes what a page load depended on as it goes wrong: the app shows "500" and no more. */
export function note(what: string, detail: unknown) {
	const { message } = explain(detail);
	const trace = window.__ciTrace;
	if (!trace) return;
	trace.push(`${now()} ms ${what}: ${message}`);
	if (trace.length > 200) trace.shift();
}

export function guarded(part: string, run: () => void) {
	try {
		run();
	} catch (error) {
		const { message, stack } = explain(error);
		note('setup ' + part, error);
		report('setup', part + ': ' + message, stack);
	}
}

/** How long an error that Firefox may have brought about itself waits for its page to be left. */
const LEAVING_MS = 1000;

/**
 * Firefox ends a page's running script as its tab is sent elsewhere (Back to another site, the address bar),
 * and no `finally` block runs: 115 by its pref `dom.ipc.cancel_content_js_when_navigating`, 162 also where
 * that reads false. Ended inside one of Svelte's computations, Svelte takes that one for still under way, and
 * whatever of the page sets state then, a timer or an answer, is refused with `state_unsafe_mutation`, until the
 * next page comes (CI run 53256142926: three timers within 35 ms).
 */
const mayBeCut = (message: string) =>
	/Firefox\//.test(navigator.userAgent) && message.includes('state_unsafe_mutation');

/**
 * Reports what the page threw or logged. What Firefox may have brought about waits a second: where its page is
 * left by then it is told as `left`, which the report notes and no scenario fails for; on a page that stays it
 * is reported as any other. `taken`: whether the page has dealt with it since.
 */
function tell(kind: 'exception' | 'rejection' | 'console', message: string, stack?: string, taken = () => false) {
	const at = now();
	if (!mayBeCut(message)) return report(kind, message, stack, at);
	note('held back for a second', message);
	const as = (kind: ErrorReport['kind']) => {
		clearTimeout(timer);
		removeEventListener('pagehide', leaving);
		if (!taken()) report(kind, message, stack, at);
	};
	const leaving = () => as('left');
	const timer = setTimeout(() => as(kind), LEAVING_MS);
	addEventListener('pagehide', leaving);
}

/** Errors, rejections and console.error, reported; the page's trace noted. */
export function reporting() {
	// A ResizeObserver that answers a frame late is reported as an error, and older browsers do so a
	// few times over one resize. Only a loop goes on.
	let late: number[] = [];
	addEventListener('error', (event) => {
		if (!event.message) return;
		if (event.message.startsWith('ResizeObserver loop')) {
			late = [...late, performance.now()].filter((at) => performance.now() - at < 1000);
			if (late.length < 20) return;
		}
		const error = event.error as Error | undefined;
		// Where it was thrown, when it has no stack: nowhere for a script whose errors the browser keeps
		// to itself ("Script error.": another origin's, or one the web inspector ran).
		const where = event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : NO_SOURCE;
		tell('exception', event.message, error?.stack || where);
	});
	// After the page's own listeners: one that recovers (a reload) takes the rejection from the report.
	addEventListener('unhandledrejection', (event) => {
		const { message, stack } = explain(event.reason);
		const taken = () => event.defaultPrevented;
		const say = () => tell('rejection', 'Unhandled ' + message, stack, taken);
		// At once where the page may be left before the next timer.
		if (mayBeCut(message)) say();
		else
			setTimeout(() => {
				if (!taken()) say();
			});
	});
	const log = console.error;
	console.error = function (...args: unknown[]) {
		try {
			const parts = args.map(explain);
			for (const one of args) if (one instanceof Error) note('caught', one);
			tell(
				'console',
				parts.map((p) => p.message).join(' '),
				parts.find((p) => p.stack)?.stack
			);
		} catch {
			// Reporting must never break the page's own logging.
		}
		return log.apply(console, args);
	};
	// A recording that would not play: the player says only that something went wrong.
	addEventListener(
		'error',
		(event) => {
			// Never throws into the page's errors (see `inputs`): an event whose target is denied.
			try {
				const media = event.target;
				if (media instanceof HTMLMediaElement)
					note(
						'media',
						`${media.error?.code} ${media.error?.message} (${media.currentSrc.slice(0, 80)})`
					);
			} catch {
				// Not a recording of the page's.
			}
		},
		true
	);
	addEventListener('vite:preloadError', (event: Event & { payload?: unknown }) =>
		note('code', event.payload)
	);
}
