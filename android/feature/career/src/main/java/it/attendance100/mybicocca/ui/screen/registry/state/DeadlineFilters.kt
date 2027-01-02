package it.attendance100.mybicocca.ui.screen.registry.state

/**
 * The timeline's filters, by the same rule as Web's `filters.ts`: they are there as soon as there is
 * one deadline, also when all are of one kind. "All" stands first and is on while no kind is; then
 * the kinds there are, in [DeadlineKind]'s order. A kind that is on stays when its last deadline
 * goes (a fee was paid), so that it can be taken off.
 */
data class DeadlineFilters(
    /** The kinds that are on; empty lists everything. */
    val selected: Set<DeadlineKind>,
    /** How many deadlines "All" has. */
    val total: Int,
    /** The kinds to offer, each with how many deadlines it has. */
    val kinds: List<Pair<DeadlineKind, Int>>,
    /** The deadlines the filters leave. */
    val shown: List<RegistryDeadline>,
)

/** The filters of [deadlines] with the [selected] kinds on; null with no deadline, which needs none. */
fun deadlineFilters(
    deadlines: List<RegistryDeadline>,
    selected: Set<DeadlineKind>,
): DeadlineFilters? {
    if (deadlines.isEmpty()) return null
    val counts = deadlines.groupingBy { it.kind }.eachCount()
    return DeadlineFilters(
        selected = selected,
        total = deadlines.size,
        kinds = DeadlineKind.entries
            .filter { it in counts || it in selected }
            .map { it to (counts[it] ?: 0) },
        shown = if (selected.isEmpty()) deadlines else deadlines.filter { it.kind in selected },
    )
}
