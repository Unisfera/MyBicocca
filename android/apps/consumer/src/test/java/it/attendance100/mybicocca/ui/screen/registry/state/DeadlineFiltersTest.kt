package it.attendance100.mybicocca.ui.screen.registry.state

import com.google.common.truth.Truth.assertThat
import org.junit.Test
import java.time.LocalDate

/** The same cases as Web's `filters.test.ts`. */
class DeadlineFiltersTest {

    private fun due(kind: DeadlineKind, day: Int) = RegistryDeadline(
        date = LocalDate.of(2026, 6, day),
        kind = kind,
        title = null,
        detail = null,
        urgency = DeadlineUrgency.Upcoming,
        onClick = {},
    )

    private val fee = due(DeadlineKind.TAX, 1)
    private val exam = due(DeadlineKind.EXAM, 2)
    private val otherFee = due(DeadlineKind.TAX, 3)
    private val result = due(DeadlineKind.RESULT, 4)

    @Test
    fun `no deadline needs no filters, also with a kind on`() {
        assertThat(deadlineFilters(emptyList(), emptySet())).isNull()
        assertThat(deadlineFilters(emptyList(), setOf(DeadlineKind.TAX))).isNull()
    }

    @Test
    fun `deadlines of one kind have their filter and its count too`() {
        val filters = deadlineFilters(listOf(fee, otherFee), emptySet())!!
        assertThat(filters.total).isEqualTo(2)
        assertThat(filters.kinds).containsExactly(DeadlineKind.TAX to 2)
        assertThat(filters.shown).containsExactly(fee, otherFee).inOrder()
    }

    @Test
    fun `the kinds there are stand in their own order, not the deadlines'`() {
        val filters = deadlineFilters(listOf(fee, exam, otherFee, result), emptySet())!!
        assertThat(filters.total).isEqualTo(4)
        assertThat(filters.kinds).containsExactly(
            DeadlineKind.RESULT to 1,
            DeadlineKind.TAX to 2,
            DeadlineKind.EXAM to 1,
        ).inOrder()
    }

    @Test
    fun `the kinds that are on leave their deadlines, and the counts stay`() {
        val filters = deadlineFilters(listOf(fee, exam, otherFee, result), setOf(DeadlineKind.EXAM, DeadlineKind.TAX))!!
        assertThat(filters.shown).containsExactly(fee, exam, otherFee).inOrder()
        assertThat(filters.total).isEqualTo(4)
        assertThat(filters.kinds).hasSize(3)
    }

    @Test
    fun `a kind that is on stays when its last deadline goes`() {
        val filters = deadlineFilters(listOf(exam), setOf(DeadlineKind.TAX))!!
        assertThat(filters.kinds).containsExactly(DeadlineKind.TAX to 0, DeadlineKind.EXAM to 1).inOrder()
        assertThat(filters.shown).isEmpty()
    }
}
