package `in`.kavach.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.compose.setContent
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.util.UUID

data class KavachUiState(
    val currentNav: NavDestination = NavDestination.Home,
    val inLab: Boolean = false,
    val serverUrl: String = "http://10.0.2.2:8787",
    val role: String = "child",
    val pairingCode: String? = null,
    val family: FamilyState? = null,
    val localStatus: DeviceStatusSnapshot = DeviceStatusSnapshot(false, false, 0, "Service not enabled"),
    val lastLabResult: SafetySummary? = null,
    val loading: Boolean = false,
    val busy: Boolean = false,
    val error: String? = null
)

class MainActivity : ComponentActivity() {
    private var uiState by mutableStateOf(KavachUiState())

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 21)
        }
        uiState = uiState.copy(
            serverUrl = KavachSecureStore.serverUrl(this),
            role = KavachSecureStore.role(this),
            localStatus = KavachSafetyService.localStatus(this)
        )

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                when {
                    uiState.inLab -> uiState = uiState.copy(inLab = false, currentNav = NavDestination.Guides)
                    uiState.currentNav != NavDestination.Home -> uiState = uiState.copy(currentNav = NavDestination.Home)
                    else -> {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                    }
                }
            }
        })

        lifecycleScope.launch {
            refreshState()
            while (isActive) {
                delay(15_000L)
                if (KavachSecureStore.token(this@MainActivity).isNotEmpty()) refreshState()
            }
        }

        setContent {
            KavachTheme {
                KavachApp(
                    state = uiState,
                    onSelectNav = { dest -> uiState = uiState.copy(currentNav = dest, inLab = false, error = null) },
                    onOpenLab = { uiState = uiState.copy(inLab = true, currentNav = NavDestination.Guides, error = null) },
                    onBackFromLab = { uiState = uiState.copy(inLab = false, currentNav = NavDestination.Guides) },
                    onRefresh = { lifecycleScope.launch { refreshState() } },
                    onCreateTeenSession = { age ->
                        runMutation {
                            val (code, fam) = KavachApiClient.createTeenSession(this@MainActivity, age)
                            uiState = uiState.copy(pairingCode = code, family = fam, role = "child")
                        }
                    },
                    onExchangeInvite = { code, age ->
                        runMutation {
                            val fam = KavachApiClient.exchangeInvitation(this@MainActivity, code, age)
                            uiState = uiState.copy(family = fam, role = "child", pairingCode = null)
                        }
                    },
                    onPairParent = { code ->
                        runMutation {
                            val fam = KavachApiClient.pairParent(this@MainActivity, code)
                            uiState = uiState.copy(family = fam, role = "parent", pairingCode = null)
                        }
                    },
                    onSaveServer = { url ->
                        runMutation {
                            val tok = KavachSecureStore.token(this@MainActivity)
                            KavachSecureStore.saveSession(this@MainActivity, url, tok, KavachSecureStore.role(this@MainActivity))
                            uiState = uiState.copy(serverUrl = KavachSecureStore.serverUrl(this@MainActivity))
                            refreshState()
                        }
                    },
                    onTogglePolicy = { key ->
                        val fam = uiState.family ?: return@KavachApp
                        runMutation {
                            val cloud = if (key == "cloudAnalysis") !fam.policy.cloudAnalysis else fam.policy.cloudAnalysis
                            val visual = if (key == "visualAnalysis") !fam.policy.visualAnalysis else fam.policy.visualAnalysis
                            val updated = KavachApiClient.updatePolicy(this@MainActivity, fam.activeTeenId, fam.revision, cloud, visual)
                            KavachSafetyService.notifyPolicyChanged()
                            uiState = uiState.copy(family = updated)
                        }
                    },
                    onApprove = { approve ->
                        val fam = uiState.family ?: return@KavachApp
                        runMutation {
                            val updated = KavachApiClient.recordApproval(this@MainActivity, fam.activeTeenId, fam.revision, approve)
                            uiState = uiState.copy(family = updated)
                        }
                    },
                    onTogglePause = {
                        val fam = uiState.family ?: return@KavachApp
                        runMutation {
                            val updated = KavachApiClient.updatePause(this@MainActivity, fam.activeTeenId, fam.stateVersion, !fam.paused)
                            uiState = uiState.copy(family = updated)
                        }
                    },
                    onSubmitSample = { text ->
                        val fam = uiState.family ?: return@KavachApp
                        runMutation {
                            val res = KavachApiClient.submitCheck(this@MainActivity, fam.activeTeenId, text, UUID.randomUUID().toString())
                            uiState = uiState.copy(lastLabResult = res)
                            refreshState()
                        }
                    },
                    onReviewSummary = { summary, reviewed ->
                        val fam = uiState.family ?: return@KavachApp
                        runMutation {
                            KavachApiClient.reviewSummary(this@MainActivity, fam.activeTeenId, summary.id, reviewed, summary.reviewVersion)
                            refreshState()
                        }
                    },
                    onOpenAccessibility = {
                        startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                    },
                    onRefreshLocalStatus = {
                        val snap = KavachSafetyService.localStatus(this@MainActivity)
                        uiState = uiState.copy(localStatus = snap)
                        lifecycleScope.launch {
                            runCatching { KavachApiClient.reportDeviceStatus(this@MainActivity, snap) }
                            refreshState()
                        }
                    },
                    onDeleteSummaries = {
                        val fam = uiState.family ?: return@KavachApp
                        runMutation {
                            KavachApiClient.deleteSummaries(this@MainActivity, fam.activeTeenId)
                            refreshState()
                        }
                    },
                    onDeleteFamily = {
                        val fam = uiState.family ?: return@KavachApp
                        runMutation {
                            KavachApiClient.deleteFamily(this@MainActivity, fam.id)
                            uiState = uiState.copy(family = null, pairingCode = null)
                        }
                    }
                )
            }
        }
    }

    override fun onResume() {
        super.onResume()
        val snap = KavachSafetyService.localStatus(this)
        uiState = uiState.copy(localStatus = snap)
        lifecycleScope.launch {
            if (KavachSecureStore.token(this@MainActivity).isNotEmpty()) {
                runCatching { KavachApiClient.reportDeviceStatus(this@MainActivity, snap) }
                refreshState()
            }
        }
    }

    private fun runMutation(block: suspend () -> Unit) {
        if (uiState.busy) return
        lifecycleScope.launch {
            uiState = uiState.copy(busy = true, error = null)
            try {
                block()
            } catch (e: KavachApiException) {
                if (e.status == 401) KavachSecureStore.clearSession(this@MainActivity)
                uiState = uiState.copy(error = e.message)
            } catch (e: Exception) {
                uiState = uiState.copy(error = e.message ?: "Request failed.")
            } finally {
                uiState = uiState.copy(busy = false)
            }
        }
    }

    private suspend fun refreshState() {
        if (KavachSecureStore.token(this).isEmpty()) return
        uiState = uiState.copy(loading = true)
        try {
            val fam = KavachApiClient.fetchState(this)
            uiState = uiState.copy(family = fam, role = fam.role, loading = false, error = null)
        } catch (e: KavachApiException) {
            if (e.status == 401) KavachSecureStore.clearSession(this)
            uiState = uiState.copy(loading = false, error = e.message)
        } catch (e: Exception) {
            uiState = uiState.copy(loading = false, error = e.message)
        }
    }
}

