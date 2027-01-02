import { DEADLINE_SOURCES, type Deadline, type DeadlineSource } from './deadlines.ts';

export interface DeadlineFilters {
	/** The kinds that are on; empty lists everything. */
	selected: ReadonlySet<DeadlineSource>;
	/** How many deadlines "All" has. */
	total: number;
	/** The kinds to offer, each with how many deadlines it has. */
	kinds: { source: DeadlineSource; count: number }[];
	/** The deadlines the filters leave. */
	shown: Deadline[];
}

/**
 * The deadlines' filters, by the same rule as Android's `DeadlineFilters.kt`: they are there as soon
 * as there is one deadline, also when all are of one kind. "All" stands first and is on while no kind
 * is; then the kinds there are, in DEADLINE_SOURCES' order. A kind that is on stays when it has no
 * deadline (an old link, a fee paid since), so that it can be taken off. Undefined with no deadline,
 * which needs none.
 */
export function deadlineFilters(
	deadlines: readonly Deadline[],
	selected: ReadonlySet<DeadlineSource>
): DeadlineFilters | undefined {
	if (deadlines.length === 0) return undefined;
	return {
		selected,
		total: deadlines.length,
		kinds: DEADLINE_SOURCES.flatMap((source) => {
			const count = deadlines.filter((item) => item.source === source).length;
			return count === 0 && !selected.has(source) ? [] : [{ source, count }];
		}),
		shown: deadlines.filter((item) => selected.size === 0 || selected.has(item.source))
	};
}

/** What the address keeps of the kinds that are on: "?kind=result,fee", or nothing for all. */
export function kindSearch(kinds: ReadonlySet<DeadlineSource>): '' | `?kind=${string}` {
	const on = DEADLINE_SOURCES.filter((source) => kinds.has(source));
	return on.length === 0 ? '' : `?kind=${on.join(',')}`;
}
