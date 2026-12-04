package `in`.kavach.app

import android.accessibilityservice.AccessibilityService
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.view.Display
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors

/**
 * Native Android AccessibilityService (P-05 / D-13).
 * Skips password fields and sensitive packages; queues encrypted samples locally and revalidates server consent before upload.
 */
class KavachSafetyService : AccessibilityService() {
    companion object {
        @Volatile
        private var instance: KavachSafetyService? = null

        @Volatile
        private var statusMessage: String = "Service not enabled"

        fun localStatus(context: Context): DeviceStatusSnapshot {
            val nm = context.getSystemService(NotificationManager::class.java)
            val channel = nm.getNotificationChannel("protection")
            val notifOk = nm.areNotificationsEnabled() && channel != null && channel.importance != NotificationManager.IMPORTANCE_NONE
            val queued = synchronized(KavachSecureStore.QUEUE_LOCK) { KavachSecureStore.queue(context).length() }
            return DeviceStatusSnapshot(
                accessibilityEnabled = instance != null,
                notificationsEnabled = notifOk,
                queuedCount = queued,
                message = statusMessage
            )
        }

        fun notifyPolicyChanged() {
            val svc = instance ?: return
            svc.handler.post { svc.postPersistentNotice("Agreement updated. Check your sharing settings.") }
        }
    }

    private val handler = Handler(Looper.getMainLooper())
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val captureWorker = Executors.newSingleThreadExecutor()
    private var lastCapture = 0L
    private var lastImage = 0L
    private var lastText = ""
    @Volatile
    private var sending = false

    private val tick = object : Runnable {
        override fun run() {
            flushQueue()
            handler.postDelayed(this, 30_000L)
        }
    }

    override fun onServiceConnected() {
        instance = this
        statusMessage = "Ready · waiting for a shared agreement"
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("protection", "Visible safety monitoring", NotificationManager.IMPORTANCE_LOW))
        nm.createNotificationChannel(NotificationChannel("guidance", "Safety check summaries", NotificationManager.IMPORTANCE_DEFAULT))
        postPersistentNotice(statusMessage)
        handler.post(tick)
    }

    private fun excludedPackage(pkg: String?): Boolean {
        if (pkg == null || pkg == packageName) return true
        return pkg.startsWith("com.android.systemui") ||
            pkg.startsWith("com.android.settings") ||
            pkg.contains("bank") ||
            pkg.contains("authenticator") ||
            pkg.contains("password") ||
            pkg.contains("permissioncontroller") ||
            pkg.contains("inputmethod")
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null || !KavachSecureStore.canCapture(this)) return
        if (excludedPackage(event.packageName?.toString())) return
        val now = System.currentTimeMillis()
        if (now - lastCapture < 12_000L) return

        val root = rootInActiveWindow ?: return
        val text = StringBuilder()
        val sensitive = booleanArrayOf(false)
        val budget = intArrayOf(0)
        readTree(root, text, sensitive, budget)
        root.recycle()

        if (sensitive[0]) {
            statusMessage = "Sensitive field on screen · skipped"
            return
        }
        val raw = text.toString()
        if (raw.length < 8 || raw == lastText) return
        lastText = raw
        lastCapture = now

        val pol = KavachSecureStore.cachedPolicyJson(this).optJSONObject("policy")
        if (pol != null && pol.optBoolean("visualAnalysis") && pol.optBoolean("cloudAnalysis") && now - lastImage > 60_000L) {
            lastImage = now
            takeScreenshot(Display.DEFAULT_DISPLAY, mainExecutor, object : TakeScreenshotCallback {
                override fun onSuccess(result: ScreenshotResult) {
                    try {
                        val current = rootInActiveWindow
                        if (current == null) {
                            result.hardwareBuffer.close()
                            return
                        }
                        val pkg = current.packageName?.toString()
                        val visible = StringBuilder()
                        val secret = booleanArrayOf(false)
                        readTree(current, visible, secret, intArrayOf(0))
                        current.recycle()
                        if (excludedPackage(pkg) || secret[0] || raw != visible.toString() || !KavachSecureStore.canCapture(this@KavachSafetyService)) {
                            result.hardwareBuffer.close()
                            return
                        }
                        val hardware = Bitmap.wrapHardwareBuffer(result.hardwareBuffer, result.colorSpace)
                        if (hardware == null) {
                            result.hardwareBuffer.close()
                            return
                        }
                        val copy = hardware.copy(Bitmap.Config.ARGB_8888, false)
                        hardware.recycle()
                        result.hardwareBuffer.close()
                        captureWorker.execute {
                            try {
                                val width = minOf(960, copy.width)
                                val scaled = Bitmap.createScaledBitmap(copy, width, maxOf(1, copy.height * width / copy.width), true)
                                val bytes = ByteArrayOutputStream()
                                scaled.compress(Bitmap.CompressFormat.JPEG, 65, bytes)
                                if (scaled != copy) scaled.recycle()
                                copy.recycle()
                                val img = if (bytes.size() <= 1_400_000) {
                                    JSONObject().put("mimeType", "image/jpeg").put("data", Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP))
                                } else null
                                enqueueSample(raw, img)
                            } catch (_: Exception) {
                                statusMessage = "Image check unavailable"
                            }
                        }
                    } catch (_: Exception) {
                        statusMessage = "Screen image unavailable"
                    }
                }

                override fun onFailure(errorCode: Int) {
                    statusMessage = "Screen image blocked · text only"
                    captureWorker.execute { enqueueSample(raw, null) }
                }
            })
        } else {
            captureWorker.execute { enqueueSample(raw, null) }
        }
    }

    private fun readTree(node: AccessibilityNodeInfo?, builder: StringBuilder, sensitive: BooleanArray, budget: IntArray) {
        if (node == null || builder.length > 10_000 || ++budget[0] > 400) return
        if (node.isPassword) {
            sensitive[0] = true
            return
        }
        if (!node.isVisibleToUser) return
        val t = node.text
        if (!t.isNullOrEmpty()) builder.append(t).append('\n')
        val d = node.contentDescription
        if (!d.isNullOrEmpty() && t == null) builder.append(d).append('\n')
        for (i in 0 until minOf(node.childCount, 80)) {
            val child = node.getChild(i)
            if (child != null) {
                readTree(child, builder, sensitive, budget)
                child.recycle()
            }
        }
    }

    private fun enqueueSample(text: String, image: JSONObject?) {
        if (!KavachSecureStore.canCapture(this)) return
        val payload = JSONObject().put("text", text.substring(0, minOf(11_000, text.length)))
        if (image != null) payload.put("image", image)
        KavachSecureStore.enqueue(this, payload)
        statusMessage = "Check queued securely"
        handler.post { flushQueue() }
    }

    private fun flushQueue() {
        if (sending || KavachSecureStore.token(this).isEmpty()) return
        sending = true
        serviceScope.launch {
            try {
                val stateJson = KavachApiClient.request(this@KavachSafetyService, "/api/state", "GET")
                KavachSecureStore.syncPolicy(this@KavachSafetyService, stateJson)
                KavachApiClient.reportDeviceStatus(this@KavachSafetyService, localStatus(this@KavachSafetyService))
                if (!KavachSecureStore.canCapture(this@KavachSafetyService)) {
                    statusMessage = "Paused · both approvals are required"
                    postPersistentNotice(statusMessage)
                    return@launch
                }
                val q: JSONArray
                synchronized(KavachSecureStore.QUEUE_LOCK) {
                    q = KavachSecureStore.queue(this@KavachSafetyService)
                    KavachSecureStore.saveQueue(this@KavachSafetyService, q)
                }
                if (q.length() == 0) {
                    statusMessage = "Monitoring supported screen text"
                    postPersistentNotice(statusMessage)
                    return@launch
                }
                val currentRev = stateJson.optInt("revision", 1)
                val teenId = KavachSecureStore.teenId(this@KavachSafetyService).ifEmpty { stateJson.optString("activeTeenId", stateJson.optString("id")) }
                for (i in 0 until minOf(q.length(), 3)) {
                    if (instance != this@KavachSafetyService) break
                    val item = q.getJSONObject(i)
                    if (item.optInt("revision") != currentRev) continue
                    val result = KavachApiClient.request(this@KavachSafetyService, "/api/v1/teens/$teenId/checks", "POST", item)
                    synchronized(KavachSecureStore.QUEUE_LOCK) {
                        val latest = KavachSecureStore.queue(this@KavachSafetyService)
                        val remaining = JSONArray()
                        for (j in 0 until latest.length()) {
                            val candidate = latest.getJSONObject(j)
                            if (item.getString("requestId") != candidate.optString("requestId")) remaining.put(candidate)
                        }
                        KavachSecureStore.saveQueue(this@KavachSafetyService, remaining)
                    }
                    statusMessage = "Check complete · summary shared"
                    if ("clear" != result.optString("category")) {
                        postGuidanceNotice(result.optString("label", "Safety summary"))
                    }
                }
                postPersistentNotice(statusMessage)
            } catch (e: KavachApiException) {
                if (e.status == 401) {
                    KavachSecureStore.clearSession(this@KavachSafetyService)
                    statusMessage = "Session revoked · queue cleared"
                } else {
                    statusMessage = "Offline or unavailable · encrypted checks pending"
                }
                postPersistentNotice(statusMessage)
            } catch (_: Exception) {
                statusMessage = "Offline or unavailable · encrypted checks pending"
                postPersistentNotice(statusMessage)
            } finally {
                sending = false
            }
        }
    }

    private fun postPersistentNotice(text: String) {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = Notification.Builder(this, "protection")
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle("Kavach · visible safety pilot")
            .setContentText(text)
            .setContentIntent(open)
            .setOngoing(true)
            .build()
        getSystemService(NotificationManager::class.java).notify(1, n)
    }

    private fun postGuidanceNotice(title: String) {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val open = PendingIntent.getActivity(this, 1, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = Notification.Builder(this, "guidance")
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText("A safety summary is ready. Open Kavach for guidance.")
            .setContentIntent(open)
            .setAutoCancel(true)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .build()
        getSystemService(NotificationManager::class.java).notify(2, n)
    }

    override fun onInterrupt() {
        statusMessage = "Accessibility interrupted"
        postPersistentNotice(statusMessage)
    }

    override fun onDestroy() {
        instance = null
        handler.removeCallbacksAndMessages(null)
        serviceScope.cancel()
        captureWorker.shutdownNow()
        getSystemService(NotificationManager::class.java).cancel(1)
        super.onDestroy()
    }
}

