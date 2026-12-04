package `in`.kavach.app

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp

fun NavDestination.icon(): ImageVector = when (this) {
    NavDestination.Home -> Icons.Outlined.GridView
    NavDestination.Activity -> Icons.Outlined.ShowChart
    NavDestination.Agreement -> Icons.Outlined.FavoriteBorder
    NavDestination.Guides -> Icons.Outlined.MenuBook
    NavDestination.Settings -> Icons.Outlined.Settings
}

@Composable
fun KavachApp(
    state: KavachUiState,
    onSelectNav: (NavDestination) -> Unit,
    onOpenLab: () -> Unit,
    onBackFromLab: () -> Unit,
    onRefresh: () -> Unit,
    onCreateTeenSession: (String) -> Unit,
    onExchangeInvite: (String, String) -> Unit,
    onPairParent: (String) -> Unit,
    onSaveServer: (String) -> Unit,
    onTogglePolicy: (String) -> Unit,
    onApprove: (Boolean) -> Unit,
    onTogglePause: () -> Unit,
    onSubmitSample: (String) -> Unit,
    onReviewSummary: (SafetySummary, Boolean) -> Unit,
    onOpenAccessibility: () -> Unit,
    onRefreshLocalStatus: () -> Unit,
    onDeleteSummaries: () -> Unit,
    onDeleteFamily: () -> Unit
) {
    val config = LocalConfiguration.current
    val wide = config.screenWidthDp >= 768
    var selectedSummary by remember { mutableStateOf<SafetySummary?>(null) }
    var selectedLesson by remember { mutableStateOf<GuideLesson?>(null) }
    var showPermissionDialog by remember { mutableStateOf(false) }

    Scaffold(
        containerColor = KavachTokens.Canvas,
        bottomBar = {
            if (!wide) {
                NavigationBar(containerColor = KavachTokens.Surface) {
                    NavDestination.entries.forEach { dest ->
                        val active = state.currentNav == dest && !state.inLab
                        NavigationBarItem(
                            selected = active,
                            onClick = { onSelectNav(dest) },
                            icon = { Icon(dest.icon(), contentDescription = null) },
                            label = { Text(dest.label, maxLines = 1) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = KavachTokens.Accent,
                                selectedTextColor = KavachTokens.Accent,
                                indicatorColor = KavachTokens.AccentSoft,
                                unselectedIconColor = KavachTokens.TextMuted,
                                unselectedTextColor = KavachTokens.TextMuted
                            )
                        )
                    }
                }
            }
        }
    ) { padding ->
        Row(modifier = Modifier.fillMaxSize().padding(padding)) {
            if (wide) {
                NavigationRail(
                    containerColor = KavachTokens.Surface,
                    header = {
                        Text(
                            "kavach.",
                            style = MaterialTheme.typography.titleLarge,
                            color = KavachTokens.TextPrimary,
                            modifier = Modifier.padding(vertical = 16.dp, horizontal = 8.dp)
                        )
                    }
                ) {
                    NavDestination.entries.forEach { dest ->
                        val active = state.currentNav == dest && !state.inLab
                        NavigationRailItem(
                            selected = active,
                            onClick = { onSelectNav(dest) },
                            icon = { Icon(dest.icon(), contentDescription = null) },
                            label = { Text(dest.label) },
                            colors = NavigationRailItemDefaults.colors(
                                selectedIconColor = KavachTokens.Accent,
                                selectedTextColor = KavachTokens.Accent,
                                indicatorColor = KavachTokens.AccentSoft
                            )
                        )
                    }
                }
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .padding(horizontal = if (wide) 24.dp else 16.dp)
            ) {
                if (!state.error.isNullOrBlank()) {
                    StatusBanner(
                        title = "Action needed",
                        message = state.error,
                        background = KavachTokens.DangerSoft,
                        foreground = KavachTokens.Danger
                    )
                }

                when {
                    state.inLab -> LabScreen(
                        state = state,
                        onBack = onBackFromLab,
                        onSubmit = onSubmitSample
                    )
                    state.currentNav == NavDestination.Home -> HomeScreen(
                        state = state,
                        onNavigate = onSelectNav,
                        onRefresh = onRefresh,
                        onOpenSummary = { selectedSummary = it }
                    )
                    state.currentNav == NavDestination.Activity -> ActivityScreen(
                        state = state,
                        onOpenSummary = { selectedSummary = it }
                    )
                    state.currentNav == NavDestination.Agreement -> AgreementScreen(
                        state = state,
                        onTogglePolicy = onTogglePolicy,
                        onApprove = onApprove,
                        onTogglePause = onTogglePause
                    )
                    state.currentNav == NavDestination.Guides -> GuidesScreen(
                        onOpenLesson = { selectedLesson = it },
                        onOpenLab = onOpenLab
                    )
                    state.currentNav == NavDestination.Settings -> SettingsScreen(
                        state = state,
                        onSaveServer = onSaveServer,
                        onCreateTeenSession = onCreateTeenSession,
                        onExchangeInvite = onExchangeInvite,
                        onPairParent = onPairParent,
                        onNavigate = onSelectNav,
                        onAskAccessibility = { showPermissionDialog = true },
                        onRefreshLocalStatus = onRefreshLocalStatus,
                        onDeleteSummaries = onDeleteSummaries,
                        onDeleteFamily = onDeleteFamily
                    )
                }
            }
        }
    }

    selectedSummary?.let { item ->
        val latest = state.family?.events?.find { it.id == item.id } ?: item
        SummaryDetailDialog(
            summary = latest,
            role = state.family?.role ?: state.role,
            onReview = { reviewed -> onReviewSummary(latest, reviewed) },
            onDismiss = { selectedSummary = null }
        )
    }

    selectedLesson?.let { lesson ->
        LessonQuizDialog(lesson = lesson, onDismiss = { selectedLesson = null })
    }

    if (showPermissionDialog) {
        AlertDialog(
            onDismissRequest = { showPermissionDialog = false },
            title = { Text("Before enabling screen access") },
            text = {
                Text(
                    "Kavach can read visible text in supported apps. If both people allow cloud analysis, text is sent to the configured AI provider. Parents receive generic summaries only. Password fields and protected screens are skipped."
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showPermissionDialog = false
                        onOpenAccessibility()
                    },
                    modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                ) { Text("I understand · Open settings") }
            },
            dismissButton = {
                OutlinedButton(
                    onClick = { showPermissionDialog = false },
                    modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                ) { Text("Go back") }
            }
        )
    }
}

@Composable
private fun ScreenHeader(title: String, subtitle: String) {
    Column(modifier = Modifier.padding(top = 16.dp, bottom = 16.dp)) {
        Text(
            title,
            style = MaterialTheme.typography.headlineMedium,
            color = KavachTokens.TextPrimary,
            modifier = Modifier.semantics { heading() }
        )
        Spacer(Modifier.height(6.dp))
        Text(subtitle, style = MaterialTheme.typography.bodyLarge, color = KavachTokens.TextMuted)
    }
}

@Composable
private fun HomeScreen(
    state: KavachUiState,
    onNavigate: (NavDestination) -> Unit,
    onRefresh: () -> Unit,
    onOpenSummary: (SafetySummary) -> Unit
) {
    val f = state.family
    val pending = f?.events?.filter { it.category != "clear" && it.status != "reviewed" } ?: emptyList()

    LazyColumn(
        verticalArrangement = Arrangement.spacedBy(16.dp),
        contentPadding = PaddingValues(bottom = 24.dp)
    ) {
        item {
            ScreenHeader(
                title = if (state.role == "parent") "Your family at a glance" else "Your safety at a glance",
                subtitle = "See what needs attention and choose your next step."
            )
        }
        item {
            val statusTitle = when {
                state.loading && f == null -> "Loading family information"
                f == null -> "Connect your family"
                !f.parentPaired || !f.teenConnected -> "Finish connecting devices"
                f.paused -> "Safety checks are paused"
                !f.active -> "Review your family agreement"
                else -> "Your agreement is approved"
            }
            val statusDesc = when {
                f == null -> "Create a teen session or enter an invitation code in Settings."
                !f.parentPaired || !f.teenConnected -> "Both parent and teen devices must connect before agreement."
                f.paused -> "Either person can resume checks when both approvals are current."
                !f.active -> "Both people need to approve the current sharing settings."
                else -> "Parents receive generic summaries. Local permissions are checked on the teen's phone."
            }
            val ctaLabel = when {
                f == null || !f.parentPaired || !f.teenConnected -> "Connect devices"
                !f.active -> "Review agreement"
                pending.isNotEmpty() -> "Review summaries"
                else -> "View agreement"
            }
            val ctaTarget = when {
                f == null || !f.parentPaired || !f.teenConnected -> NavDestination.Settings
                !f.active -> NavDestination.Agreement
                pending.isNotEmpty() -> NavDestination.Activity
                else -> NavDestination.Agreement
            }

            Surface(
                color = KavachTokens.Feature,
                shape = MaterialTheme.shapes.large,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text("Family status", color = KavachTokens.FeatureMuted, style = MaterialTheme.typography.bodyMedium)
                    Spacer(Modifier.height(6.dp))
                    Text(statusTitle, color = KavachTokens.FeatureText, style = MaterialTheme.typography.titleLarge)
                    Spacer(Modifier.height(8.dp))
                    Text(statusDesc, color = KavachTokens.FeatureMuted, style = MaterialTheme.typography.bodyLarge)
                    Spacer(Modifier.height(16.dp))
                    HorizontalDivider(color = KavachTokens.FeatureDivider)
                    Spacer(Modifier.height(16.dp))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column {
                            Text(
                                text = if (f == null) "—" else pending.size.toString(),
                                color = KavachTokens.FeatureText,
                                style = MaterialTheme.typography.headlineMedium,
                                fontWeight = FontWeight.Bold
                            )
                            Text("summaries to review", color = KavachTokens.FeatureMuted, style = MaterialTheme.typography.bodyMedium)
                        }
                        Button(
                            onClick = { onNavigate(ctaTarget) },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = KavachTokens.FeatureText,
                                contentColor = KavachTokens.Feature
                            ),
                            modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                        ) { Text(ctaLabel) }
                    }
                }
            }
        }

        item {
            val step1 = f?.parentPaired == true && f.teenConnected
            val step2 = f?.childApproved == true && f.parentApproved
            val step3 = state.localStatus.accessibilityEnabled && state.localStatus.notificationsEnabled
            val completed = listOf(step1, step2, step3).count { it }
            Surface(
                color = KavachTokens.SetupSurface,
                shape = MaterialTheme.shapes.medium,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text("Your setup checklist", style = MaterialTheme.typography.titleLarge, color = KavachTokens.Feature)
                    Spacer(Modifier.height(4.dp))
                    Text("$completed of 3 confirmed", style = MaterialTheme.typography.bodyMedium, color = KavachTokens.Feature)
                    Spacer(Modifier.height(12.dp))
                    SetupStepRow(1, step1, "Connect parent and teen", "Use an 8-digit code between devices.") { onNavigate(NavDestination.Settings) }
                    SetupStepRow(2, step2, "Agree on what is shared", "Review the family agreement on both devices.") { onNavigate(NavDestination.Agreement) }
                    SetupStepRow(3, step3, "Check teen's Android setup", "Accessibility & notifications on this phone.") { onNavigate(NavDestination.Settings) }
                }
            }
        }

        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = KavachTokens.Surface),
                border = BorderStroke(1.dp, KavachTokens.Border)
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Row(
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("To review (${pending.size})", style = MaterialTheme.typography.titleLarge)
                        TextButton(
                            onClick = { onNavigate(NavDestination.Activity) },
                            modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                        ) { Text("View all") }
                    }
                    if (pending.isEmpty()) {
                        Text(
                            "No unreviewed concerns in the checks shown. Private messages and images stay off this dashboard.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = KavachTokens.TextMuted
                        )
                    } else {
                        pending.take(3).forEach { summary ->
                            HorizontalDivider(color = KavachTokens.Border, modifier = Modifier.padding(vertical = 8.dp))
                            SummaryRow(summary = summary, onClick = { onOpenSummary(summary) })
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    OutlinedButton(
                        onClick = onRefresh,
                        modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                    ) { Text("Refresh status") }
                }
            }
        }
    }
}

@Composable
private fun SetupStepRow(index: Int, done: Boolean, title: String, subtitle: String, onClick: () -> Unit) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp)
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(32.dp)
                .clip(CircleShape)
                .background(if (done) KavachTokens.Success else KavachTokens.Surface)
                .border(1.dp, if (done) KavachTokens.Success else KavachTokens.ControlBorder, CircleShape)
        ) {
            Text(
                if (done) "✓" else index.toString(),
                color = if (done) Color.White else KavachTokens.Feature,
                fontWeight = FontWeight.SemiBold
            )
        }
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleMedium, color = KavachTokens.TextPrimary)
            Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = KavachTokens.TextMuted)
        }
    }
}

@Composable
private fun ActivityScreen(state: KavachUiState, onOpenSummary: (SafetySummary) -> Unit) {
    var filter by remember { mutableStateOf("pending") }
    val all = state.family?.events ?: emptyList()
    val filtered = all.filter {
        when (filter) {
            "pending" -> it.category != "clear" && it.status != "reviewed"
            "reviewed" -> it.status == "reviewed"
            else -> true
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        ScreenHeader("Safety activity", "Read shared summaries and find a helpful next step.")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(bottom = 12.dp)) {
            listOf("pending" to "To review", "reviewed" to "Reviewed", "all" to "All").forEach { (id, label) ->
                FilterChip(
                    selected = filter == id,
                    onClick = { filter = id },
                    label = { Text(label) },
                    modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                )
            }
        }
        if (filtered.isEmpty()) {
            Card(
                colors = CardDefaults.cardColors(containerColor = KavachTokens.Surface),
                border = BorderStroke(1.dp, KavachTokens.Border),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    "No matching summaries. A summary is a reason to check in, not proof harm occurred.",
                    modifier = Modifier.padding(20.dp),
                    color = KavachTokens.TextMuted
                )
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), contentPadding = PaddingValues(bottom = 24.dp)) {
                items(filtered, key = { it.id }) { item ->
                    Card(
                        colors = CardDefaults.cardColors(containerColor = KavachTokens.Surface),
                        border = BorderStroke(1.dp, KavachTokens.Border)
                    ) {
                        Box(modifier = Modifier.padding(16.dp)) {
                            SummaryRow(summary = item, onClick = { onOpenSummary(item) })
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SummaryRow(summary: SafetySummary, onClick: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
            .clickable(onClick = onClick)
    ) {
        Row(
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(summary.label, style = MaterialTheme.typography.titleMedium)
            val statusLabel = if (summary.status == "reviewed") "Reviewed" else if (summary.uncertain) "Needs context" else "To review"
            Surface(
                color = if (summary.status == "reviewed") KavachTokens.SuccessSoft else KavachTokens.WarningSoft,
                shape = RoundedCornerShape(6.dp)
            ) {
                Text(
                    statusLabel,
                    color = if (summary.status == "reviewed") KavachTokens.Success else KavachTokens.Warning,
                    style = MaterialTheme.typography.labelLarge,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                )
            }
        }
        Spacer(Modifier.height(4.dp))
        Text(summary.summary, style = MaterialTheme.typography.bodyMedium, color = KavachTokens.TextMuted)
    }
}

@Composable
private fun AgreementScreen(
    state: KavachUiState,
    onTogglePolicy: (String) -> Unit,
    onApprove: (Boolean) -> Unit,
    onTogglePause: () -> Unit
) {
    val f = state.family
    Column(
        verticalArrangement = Arrangement.spacedBy(16.dp),
        modifier = Modifier.verticalScroll(rememberScrollState()).padding(bottom = 24.dp)
    ) {
        ScreenHeader("Family agreement", "Choose what is shared and review your approvals together.")
        if (f == null) {
            Text("Connect your family in Settings first.", color = KavachTokens.TextMuted)
            return@Column
        }
        Card(
            colors = CardDefaults.cardColors(containerColor = KavachTokens.Surface),
            border = BorderStroke(1.dp, KavachTokens.Border)
        ) {
            Column(modifier = Modifier.padding(20.dp)) {
                Text("Sharing settings · Revision ${f.revision}", style = MaterialTheme.typography.titleLarge)
                Spacer(Modifier.height(12.dp))
                PolicySwitchRow(
                    title = "Share uncertain findings",
                    description = "Low confidence checks reach the parent clearly labelled as needing context.",
                    checked = true,
                    enabled = false,
                    onToggle = {}
                )
                PolicySwitchRow(
                    title = "Allow cloud text processing",
                    description = "Text is sent to the configured AI provider, never raw to parents.",
                    checked = f.policy.cloudAnalysis,
                    enabled = !state.busy,
                    onToggle = { onTogglePolicy("cloudAnalysis") }
                )
                PolicySwitchRow(
                    title = "Allow screen image analysis",
                    description = "Enable only for synthetic demonstrations with cloud enabled.",
                    checked = f.policy.visualAnalysis,
                    enabled = !state.busy,
                    onToggle = { onTogglePolicy("visualAnalysis") }
                )
            }
        }

        Card(
            colors = CardDefaults.cardColors(containerColor = KavachTokens.Surface),
            border = BorderStroke(1.dp, KavachTokens.Border)
        ) {
            Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Approval from both of you", style = MaterialTheme.typography.titleLarge)
                ApprovalBadgeRow("Teen approval", f.childApproved)
                ApprovalBadgeRow("Parent approval", f.parentApproved)
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.fillMaxWidth()) {
                    Button(
                        onClick = { onApprove(true) },
                        enabled = !state.busy,
                        modifier = Modifier.weight(1f).defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                    ) { Text("Agree as ${if (f.role == "child") "teen" else "parent"}") }
                    OutlinedButton(
                        onClick = { onApprove(false) },
                        enabled = !state.busy,
                        modifier = Modifier.weight(1f).defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                    ) { Text("Withdraw") }
                }
                OutlinedButton(
                    onClick = onTogglePause,
                    enabled = !state.busy,
                    modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                ) { Text(if (f.paused) "Resume checks" else "Pause checks") }
            }
        }
    }
}

@Composable
private fun PolicySwitchRow(title: String, description: String, checked: Boolean, enabled: Boolean, onToggle: () -> Unit) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            Text(description, style = MaterialTheme.typography.bodyMedium, color = KavachTokens.TextMuted)
        }
        Switch(checked = checked, onCheckedChange = { if (enabled) onToggle() }, enabled = enabled)
    }
}

@Composable
private fun ApprovalBadgeRow(label: String, approved: Boolean) {
    Row(
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier.fillMaxWidth()
    ) {
        Text(label, style = MaterialTheme.typography.bodyLarge)
        Surface(
            color = if (approved) KavachTokens.SuccessSoft else KavachTokens.WarningSoft,
            shape = RoundedCornerShape(6.dp)
        ) {
            Text(
                if (approved) "Agreed" else "Pending",
                color = if (approved) KavachTokens.Success else KavachTokens.Warning,
                style = MaterialTheme.typography.labelLarge,
                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
            )
        }
    }
}

@Composable
private fun GuidesScreen(onOpenLesson: (GuideLesson) -> Unit, onOpenLab: () -> Unit) {
    LazyColumn(
        verticalArrangement = Arrangement.spacedBy(16.dp),
        contentPadding = PaddingValues(bottom = 24.dp)
    ) {
        item { ScreenHeader("Guides for your family", "Practical advice for conversations that matter.") }
        items(KavachContent.lessons, key = { it.id }) { lesson ->
            val bg = when (lesson.id) {
                "pressure" -> KavachTokens.GuideLavender
                "boundaries" -> KavachTokens.GuideSand
                else -> KavachTokens.SetupSurface
            }
            Surface(color = bg, shape = MaterialTheme.shapes.large, modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text(lesson.tag, style = MaterialTheme.typography.bodyMedium, color = KavachTokens.TextMuted)
                    Spacer(Modifier.height(6.dp))
                    Text(lesson.title, style = MaterialTheme.typography.titleLarge)
                    Spacer(Modifier.height(6.dp))
                    Text(lesson.description, style = MaterialTheme.typography.bodyLarge, color = KavachTokens.TextMuted)
                    Spacer(Modifier.height(12.dp))
                    OutlinedButton(
                        onClick = { onOpenLesson(lesson) },
                        modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                    ) { Text("Read guide") }
                }
            }
        }
        item {
            Surface(color = KavachTokens.AccentSoft, shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text("See how a safety summary works", style = MaterialTheme.typography.titleLarge)
                    Spacer(Modifier.height(6.dp))
                    Text("Try a made-up example in English, Hindi or Hinglish.", style = MaterialTheme.typography.bodyMedium, color = KavachTokens.TextMuted)
                    Spacer(Modifier.height(12.dp))
                    Button(
                        onClick = onOpenLab,
                        modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                    ) { Text("Try a safety check") }
                }
            }
        }
    }
}

@Composable
private fun LabScreen(state: KavachUiState, onBack: () -> Unit, onSubmit: (String) -> Unit) {
    var sampleText by remember { mutableStateOf(KavachContent.samples.first().text) }
    Column(
        verticalArrangement = Arrangement.spacedBy(16.dp),
        modifier = Modifier.verticalScroll(rememberScrollState()).padding(bottom = 24.dp)
    ) {
        TextButton(onClick = onBack, modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)) {
            Text("Back to Guides")
        }
        ScreenHeader("Try a safety check", "Use a made-up example to see how a summary works.")
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            KavachContent.samples.take(3).forEach { s ->
                FilterChip(
                    selected = sampleText == s.text,
                    onClick = { sampleText = s.text },
                    label = { Text(s.name) },
                    modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                )
            }
        }
        OutlinedTextField(
            value = sampleText,
            onValueChange = { sampleText = it },
            label = { Text("Example text") },
            minLines = 4,
            modifier = Modifier.fillMaxWidth()
        )
        Button(
            onClick = { onSubmit(sampleText) },
            enabled = !state.busy && state.family?.role == "child",
            modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
        ) {
            Text(if (state.busy) "Checking…" else if (state.family?.role == "child") "Check this example" else "Checks run from teen session")
        }
        state.lastLabResult?.let { res ->
            Card(
                colors = CardDefaults.cardColors(containerColor = KavachTokens.Surface),
                border = BorderStroke(1.dp, KavachTokens.Border)
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Text(res.label, style = MaterialTheme.typography.titleLarge)
                    Spacer(Modifier.height(6.dp))
                    Text(res.summary, style = MaterialTheme.typography.bodyLarge, color = KavachTokens.TextMuted)
                    Spacer(Modifier.height(8.dp))
                    Text(res.advice, style = MaterialTheme.typography.bodyMedium, color = KavachTokens.Accent)
                }
            }
        }
    }
}

@Composable
private fun SettingsScreen(
    state: KavachUiState,
    onSaveServer: (String) -> Unit,
    onCreateTeenSession: (String) -> Unit,
    onExchangeInvite: (String, String) -> Unit,
    onPairParent: (String) -> Unit,
    onNavigate: (NavDestination) -> Unit,
    onAskAccessibility: () -> Unit,
    onRefreshLocalStatus: () -> Unit,
    onDeleteSummaries: () -> Unit,
    onDeleteFamily: () -> Unit
) {
    var serverInput by remember(state.serverUrl) { mutableStateOf(state.serverUrl) }
    var inviteCodeInput by remember { mutableStateOf("") }
    var pairCodeInput by remember { mutableStateOf("") }
    var selectedAge by remember { mutableStateOf("13–15") }

    Column(
        verticalArrangement = Arrangement.spacedBy(16.dp),
        modifier = Modifier.verticalScroll(rememberScrollState()).padding(bottom = 24.dp)
    ) {
        ScreenHeader("Settings", "Connect devices, check Android permissions, and manage data.")

        Card(colors = CardDefaults.cardColors(containerColor = KavachTokens.Surface), border = BorderStroke(1.dp, KavachTokens.Border)) {
            Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Connect devices", style = MaterialTheme.typography.titleLarge)
                if (state.family != null) {
                    Text("Connected as ${if (state.family.role == "child") "teen" else "parent"} · Age ${state.family.age}")
                    if (!state.pairingCode.isNullOrBlank()) {
                        Surface(color = KavachTokens.AccentSoft, shape = MaterialTheme.shapes.small, modifier = Modifier.fillMaxWidth()) {
                            Text(
                                state.pairingCode,
                                style = MaterialTheme.typography.headlineMedium,
                                color = KavachTokens.Feature,
                                modifier = Modifier.padding(16.dp)
                            )
                        }
                    }
                    Button(
                        onClick = { onNavigate(NavDestination.Agreement) },
                        modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                    ) { Text("Review agreement") }
                } else {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("13–15", "16–17").forEach { age ->
                            FilterChip(
                                selected = selectedAge == age,
                                onClick = { selectedAge = age },
                                label = { Text("$age years") },
                                modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                            )
                        }
                    }
                    Button(
                        onClick = { onCreateTeenSession(selectedAge) },
                        enabled = !state.busy,
                        modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                    ) { Text("Create teen session") }
                    OutlinedTextField(
                        value = inviteCodeInput,
                        onValueChange = { inviteCodeInput = it.filter(Char::isDigit).take(8) },
                        label = { Text("8-digit parent invitation code") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedButton(
                        onClick = { onExchangeInvite(inviteCodeInput, selectedAge) },
                        enabled = !state.busy && inviteCodeInput.length == 8,
                        modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                    ) { Text("Join family as teen") }
                    HorizontalDivider(color = KavachTokens.Border)
                    OutlinedTextField(
                        value = pairCodeInput,
                        onValueChange = { pairCodeInput = it.filter(Char::isDigit).take(8) },
                        label = { Text("8-digit teen pairing code (parent device)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedButton(
                        onClick = { onPairParent(pairCodeInput) },
                        enabled = !state.busy && pairCodeInput.length == 8,
                        modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                    ) { Text("Connect as parent") }
                }
            }
        }

        Card(colors = CardDefaults.cardColors(containerColor = KavachTokens.Surface), border = BorderStroke(1.dp, KavachTokens.Border)) {
            Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Android permissions & queue", style = MaterialTheme.typography.titleLarge)
                Text("Accessibility service: ${if (state.localStatus.accessibilityEnabled) "Enabled on this phone" else "Not enabled"}")
                Text("Notifications: ${if (state.localStatus.notificationsEnabled) "Enabled" else "Off"}")
                Text("Encrypted queue: ${state.localStatus.queuedCount} pending")
                Text(state.localStatus.message, style = MaterialTheme.typography.bodyMedium, color = KavachTokens.TextMuted)
                Button(
                    onClick = onAskAccessibility,
                    modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                ) { Text("Open permission settings") }
                OutlinedButton(
                    onClick = onRefreshLocalStatus,
                    modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                ) { Text("Refresh device status") }
            }
        }

        Card(colors = CardDefaults.cardColors(containerColor = KavachTokens.Surface), border = BorderStroke(1.dp, KavachTokens.Border)) {
            Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Development server & data", style = MaterialTheme.typography.titleLarge)
                OutlinedTextField(
                    value = serverInput,
                    onValueChange = { serverInput = it },
                    label = { Text("Server origin") },
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedButton(
                    onClick = { onSaveServer(serverInput) },
                    modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                ) { Text("Save server address") }
                if (state.family != null) {
                    OutlinedButton(
                        onClick = onDeleteSummaries,
                        modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                    ) { Text("Delete shared summaries", color = KavachTokens.Danger) }
                    OutlinedButton(
                        onClick = onDeleteFamily,
                        modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                    ) { Text("Delete family and revoke sessions", color = KavachTokens.Danger) }
                }
            }
        }
    }
}

@Composable
private fun StatusBanner(title: String, message: String, background: Color, foreground: Color) {
    Surface(color = background, shape = MaterialTheme.shapes.small, modifier = Modifier.fillMaxWidth().padding(top = 12.dp)) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(title, fontWeight = FontWeight.SemiBold, color = foreground)
            Text(message, style = MaterialTheme.typography.bodyMedium, color = foreground)
        }
    }
}

@Composable
private fun SummaryDetailDialog(
    summary: SafetySummary,
    role: String,
    onReview: (Boolean) -> Unit,
    onDismiss: () -> Unit
) {
    val reviewed = summary.status == "reviewed"
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(summary.label) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(summary.summary)
                Surface(color = KavachTokens.AccentSoft, shape = MaterialTheme.shapes.small) {
                    Text(
                        if (role == "parent") summary.parentAdvice else summary.advice,
                        color = KavachTokens.Accent,
                        modifier = Modifier.padding(12.dp)
                    )
                }
                Text(
                    "Signal strength: ${summary.confidence} · Engine: ${summary.engine}. Private messages and images are never included.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = KavachTokens.TextMuted
                )
            }
        },
        confirmButton = {
            if (role == "parent" && summary.category != "clear") {
                Button(
                    onClick = { onReview(!reviewed) },
                    modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                ) { Text(if (reviewed) "Move back to review" else "Mark as reviewed") }
            }
        },
        dismissButton = {
            OutlinedButton(
                onClick = onDismiss,
                modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
            ) { Text("Close") }
        }
    )
}

@Composable
private fun LessonQuizDialog(lesson: GuideLesson, onDismiss: () -> Unit) {
    var picked by remember { mutableStateOf<Int?>(null) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(lesson.title) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(lesson.body)
                Text(lesson.question, fontWeight = FontWeight.SemiBold)
                lesson.options.forEachIndexed { idx, opt ->
                    OutlinedButton(
                        onClick = { picked = idx },
                        modifier = Modifier.fillMaxWidth().defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
                    ) { Text(opt) }
                }
                picked?.let {
                    Text(
                        lesson.explanation,
                        color = if (it == lesson.answerIndex) KavachTokens.Success else KavachTokens.Warning
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = onDismiss,
                modifier = Modifier.defaultMinSize(minHeight = KavachTokens.MinTouchTarget)
            ) { Text("Done") }
        }
    )
}

