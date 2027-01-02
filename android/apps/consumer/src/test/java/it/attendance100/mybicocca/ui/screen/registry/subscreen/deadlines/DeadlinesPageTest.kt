package it.attendance100.mybicocca.ui.screen.registry.subscreen.deadlines

import android.content.Context
import android.provider.Settings
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertTouchHeightIsEqualTo
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotSelected
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.test.core.app.ApplicationProvider
import com.google.common.truth.Truth.assertWithMessage
import io.mockk.mockk
import it.attendance100.mybicocca.core.os.DeviceType
import it.attendance100.mybicocca.core.os.LocalDeviceType
import it.attendance100.mybicocca.core.os.LocalHapticManager
import it.attendance100.mybicocca.core.os.LocalIsTestEnvironment
import it.attendance100.mybicocca.ui.component.modal.SheetPage
import it.attendance100.mybicocca.ui.screen.registry.state.DeadlineKind
import it.attendance100.mybicocca.ui.screen.registry.state.DeadlineUrgency
import it.attendance100.mybicocca.ui.screen.registry.state.RegistryDeadline
import it.attendance100.mybicocca.ui.theme.BicoccaTheme
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.time.LocalDate

/** The filters of the deadlines' sheet: always there with a deadline, and told to TalkBack. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "it-w320dp-h891dp-420dpi")
class DeadlinesPageTest {

    @get:Rule
    val compose = createComposeRule()

    private val restoration = StateRestorationTester(compose)
    private var deadlines by mutableStateOf(emptyList<RegistryDeadline>())

    @Before
    fun setUp() {
        val resolver = ApplicationProvider.getApplicationContext<Context>().contentResolver
        Settings.Global.putFloat(resolver, Settings.Global.ANIMATOR_DURATION_SCALE, 0f)
    }

    private fun due(kind: DeadlineKind, title: String) = RegistryDeadline(
        date = LocalDate.now().plusDays(2),
        kind = kind,
        title = title,
        detail = null,
        urgency = DeadlineUrgency.Urgent,
        onClick = {},
    )

    private fun open(vararg listed: RegistryDeadline, textScale: Float = 1f) {
        deadlines = listed.toList()
        restoration.setContent {
            CompositionLocalProvider(
                LocalHapticManager provides mockk(relaxed = true),
                LocalDeviceType provides DeviceType.Phone,
                LocalIsTestEnvironment provides true,
                LocalDensity provides Density(LocalDensity.current.density, textScale),
            ) {
                BicoccaTheme(dark = false) {
                    SheetPage(header = deadlinesHeader(deadlines, loading = false)) {
                        DeadlinesPage(deadlines, loading = false, failure = null, onRetry = {})
                    }
                }
            }
        }
        compose.waitForIdle()
    }

    private fun chip(spoken: String): SemanticsNodeInteraction =
        compose.onNodeWithContentDescription(spoken).performScrollTo()

    @Test
    fun `deadlines of one kind have the filters too`() {
        open(due(DeadlineKind.TAX, "Prima rata"), due(DeadlineKind.TAX, "Seconda rata"))

        chip("Tutte, 2 scadenze").assertIsDisplayed().assertIsSelected().assertTouchHeightIsEqualTo(48.dp)
        chip("Tasse, 2 scadenze").assertIsDisplayed().assertIsNotSelected().assertTouchHeightIsEqualTo(48.dp)
    }

    @Test
    fun `a kind leaves its deadlines only, across a rotation too, and all brings them back`() {
        open(due(DeadlineKind.TAX, "Prima rata"), due(DeadlineKind.EXAM, "Basi di Dati"))

        chip("Tasse, 1 scadenza").performClick()
        chip("Tasse, 1 scadenza").assertIsSelected()
        chip("Tutte, 2 scadenze").assertIsNotSelected()
        compose.onNodeWithText("Basi di Dati").assertDoesNotExist()

        restoration.emulateSavedInstanceStateRestore()
        chip("Tasse, 1 scadenza").assertIsSelected()
        compose.onNodeWithText("Basi di Dati").assertDoesNotExist()

        chip("Tutte, 2 scadenze").performClick()
        chip("Tasse, 1 scadenza").assertIsNotSelected()
        compose.onNodeWithText("Basi di Dati").assertIsDisplayed()
    }

    @Test
    fun `when the last deadline of a kind goes the page says so and offers all`() {
        open(due(DeadlineKind.TAX, "Prima rata"), due(DeadlineKind.EXAM, "Basi di Dati"))
        chip("Tasse, 1 scadenza").performClick()

        deadlines = deadlines.filter { it.kind == DeadlineKind.EXAM }
        compose.waitForIdle()
        compose.onNodeWithText("Nessuna scadenza di questo tipo.").assertIsDisplayed()
        chip("Tasse, 0 scadenze").assertIsSelected()

        compose.onNodeWithText("Mostra tutte").performClick()
        compose.onNodeWithText("Basi di Dati").assertIsDisplayed()
        compose.onNodeWithContentDescription("Tasse, 0 scadenze").assertDoesNotExist()
    }

    @Test
    fun `in text twice as large no word loses a letter, and the month stays in one piece`() {
        open(
            due(DeadlineKind.TAX, "Contributo onnicomprensivo a.a. 2026/2027, seconda rata di tre"),
            due(DeadlineKind.BOOKING, "Laboratorio di Programmazione Web"),
            textScale = 2f,
        )

        val texts = compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), useUnmergedTree = true)
            .fetchSemanticsNodes()
            .map { node ->
                val layouts = mutableListOf<TextLayoutResult>()
                node.config[SemanticsActions.GetTextLayoutResult].action!!(layouts)
                layouts.single()
            }
        assertWithMessage("texts on the page").that(texts.size).isAtLeast(10)
        texts.forEach { text ->
            val words = text.layoutInput.text.text
            assertWithMessage("'$words' ends with an ellipsis")
                .that((0 until text.lineCount).any { text.isLineEllipsized(it) }).isFalse()
            // Not didOverflowWidth: it counts the fraction of a pixel a width is rounded by.
            val widest = (0 until text.lineCount).maxOf { text.getLineRight(it) - text.getLineLeft(it) }
            assertWithMessage("width of '$words'").that(widest).isAtMost(text.size.width + 1f)
        }
        val month = texts.filter { Regex("\\p{Lu}{3}").matches(it.layoutInput.text.text) }
        assertWithMessage("months").that(month).isNotEmpty()
        month.forEach { assertWithMessage("lines of the month").that(it.lineCount).isEqualTo(1) }
    }
}
