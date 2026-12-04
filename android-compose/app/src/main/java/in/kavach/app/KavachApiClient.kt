package `in`.kavach.app

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URI
import java.nio.charset.StandardCharsets

class KavachApiException(val status: Int, override val message: String, val code: String? = null) : Exception(message)

object KavachApiClient {
    suspend fun request(
        context: Context,
        path: String,
        method: String = "GET",
        body: JSONObject? = null,
        baseOverride: String? = null
    ): JSONObject = withContext(Dispatchers.IO) {
        require(path.startsWith("/api/")) { "Invalid API path" }
        val base = baseOverride ?: KavachSecureStore.serverUrl(context)
        val uri = URI(base + path)
        require("https" == uri.scheme || (BuildConfig.DEBUG && "http" == uri.scheme)) {
            "Release builds require HTTPS."
        }
        val conn = (uri.toURL().openConnection() as HttpURLConnection).apply {
            connectTimeout = 8000
            readTimeout = 35000
            instanceFollowRedirects = false
            requestMethod = method
            setRequestProperty("Content-Type", "application/json")
            val bearer = KavachSecureStore.token(context)
            if (bearer.isNotEmpty()) setRequestProperty("Authorization", "Bearer $bearer")
        }
        try {
            if (body != null) {
                conn.doOutput = true
                conn.outputStream.use { it.write(body.toString().toByteArray(StandardCharsets.UTF_8)) }
            }
            val status = conn.responseCode
            val stream = (if (status < 400) conn.inputStream else conn.errorStream)
                ?: throw KavachApiException(status, "Server unavailable ($status)")
            val raw = stream.use { input ->
                val buffer = ByteArray(8192)
                val out = ByteArrayOutputStream()
                while (true) {
                    val count = input.read(buffer)
                    if (count == -1) break
                    out.write(buffer, 0, count)
                    if (out.size() > 2_000_000) throw KavachApiException(502, "Server response too large")
                }
                out.toString(StandardCharsets.UTF_8.name())
            }
            val json = runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
            if (status >= 400) {
                throw KavachApiException(
                    status,
                    json.optString("error", "Request failed ($status)"),
                    json.optString("code", "").ifEmpty { null }
                )
            }
            json
        } finally {
            conn.disconnect()
        }
    }

    suspend fun createTeenSession(context: Context, age: String): Pair<String, FamilyState> {
        val body = JSONObject().put("age", age).put("platform", "android")
        val res = request(context, "/api/families", "POST", body)
        val token = res.getString("token")
        val deviceId = res.optString("deviceId", "")
        val stateJson = res.getJSONObject("state")
        val state = parseFamilyState(stateJson)
        KavachSecureStore.saveSession(context, KavachSecureStore.serverUrl(context), token, "child", deviceId, state.activeTeenId)
        KavachSecureStore.syncPolicy(context, stateJson)
        return res.getString("code") to state
    }

    suspend fun exchangeInvitation(context: Context, code: String, age: String): FamilyState {
        val body = JSONObject().put("code", code).put("age", age).put("platform", "android")
        val res = request(context, "/api/v1/invitations/exchange", "POST", body)
        val token = res.getString("token")
        val deviceId = res.optString("deviceId", "")
        val teenId = res.optString("teenId", "")
        val stateJson = res.getJSONObject("state")
        val state = parseFamilyState(stateJson)
        KavachSecureStore.saveSession(context, KavachSecureStore.serverUrl(context), token, "child", deviceId, teenId.ifEmpty { state.activeTeenId })
        KavachSecureStore.syncPolicy(context, stateJson)
        return state
    }

    suspend fun pairParent(context: Context, code: String): FamilyState {
        val res = request(context, "/api/pair", "POST", JSONObject().put("code", code))
        val token = res.getString("token")
        val stateJson = res.getJSONObject("state")
        val state = parseFamilyState(stateJson)
        KavachSecureStore.saveSession(context, KavachSecureStore.serverUrl(context), token, "parent", "", state.activeTeenId)
        KavachSecureStore.syncPolicy(context, stateJson)
        return state
    }

    suspend fun fetchState(context: Context): FamilyState {
        val stateJson = request(context, "/api/state", "GET")
        KavachSecureStore.syncPolicy(context, stateJson)
        return parseFamilyState(stateJson)
    }

    suspend fun reportDeviceStatus(context: Context, localStatus: DeviceStatusSnapshot) {
        val deviceId = KavachSecureStore.deviceId(context)
        if (deviceId.isEmpty() || KavachSecureStore.role(context) != "child") return
        val body = JSONObject()
            .put("accessibilityEnabled", localStatus.accessibilityEnabled)
            .put("notificationsEnabled", localStatus.notificationsEnabled)
            .put("queuedCount", localStatus.queuedCount)
            .put("reasonCode", if (localStatus.accessibilityEnabled) "ok" else "accessibility_off")
            .put("observedAt", System.currentTimeMillis())
            .put("statusVersion", KavachSecureStore.nextStatusVersion(context))
        request(context, "/api/v1/devices/$deviceId/status", "PUT", body)
    }

    suspend fun updatePolicy(context: Context, teenId: String, revision: Int, cloud: Boolean, visual: Boolean): FamilyState {
        val body = JSONObject()
            .put("expectedRevision", revision)
            .put("cloudAnalysis", cloud)
            .put("visualAnalysis", visual)
        val stateJson = request(context, "/api/v1/teens/$teenId/agreement/revisions", "POST", body)
        KavachSecureStore.syncPolicy(context, stateJson)
        return parseFamilyState(stateJson)
    }

    suspend fun recordApproval(context: Context, teenId: String, revision: Int, approve: Boolean): FamilyState {
        val body = JSONObject().put("expectedRevision", revision).put("approve", approve)
        val stateJson = request(context, "/api/v1/teens/$teenId/agreement/approval", "PUT", body)
        KavachSecureStore.syncPolicy(context, stateJson)
        return parseFamilyState(stateJson)
    }

    suspend fun updatePause(context: Context, teenId: String, stateVersion: Int, paused: Boolean): FamilyState {
        val body = JSONObject().put("expectedStateVersion", stateVersion).put("paused", paused)
        val stateJson = request(context, "/api/v1/teens/$teenId/participation", "PUT", body)
        KavachSecureStore.syncPolicy(context, stateJson)
        return parseFamilyState(stateJson)
    }

    suspend fun submitCheck(context: Context, teenId: String, text: String, requestId: String): SafetySummary {
        val body = JSONObject().put("text", text).put("requestId", requestId)
        val json = request(context, "/api/v1/teens/$teenId/checks", "POST", body)
        return parseSummary(json)
    }

    suspend fun reviewSummary(context: Context, teenId: String, summaryId: String, reviewed: Boolean, expectedVersion: Int): SafetySummary {
        val body = JSONObject().put("reviewed", reviewed).put("expectedVersion", expectedVersion)
        val json = request(context, "/api/v1/teens/$teenId/summaries/$summaryId/review", "PUT", body)
        return parseSummary(json)
    }

    suspend fun deleteSummaries(context: Context, teenId: String) {
        request(context, "/api/v1/teens/$teenId/summary-deletions", "POST", JSONObject())
    }

    suspend fun deleteFamily(context: Context, familyId: String) {
        request(context, "/api/v1/families/$familyId/deletions", "POST", JSONObject())
        KavachSecureStore.clearSession(context)
    }

    fun parseFamilyState(json: JSONObject): FamilyState {
        val p = json.optJSONObject("policy") ?: JSONObject()
        val devArr = json.optJSONArray("devices") ?: JSONArray()
        val devices = buildList {
            for (i in 0 until devArr.length()) {
                val d = devArr.getJSONObject(i)
                add(
                    DeviceInfo(
                        id = d.optString("id"),
                        label = d.optString("label", "Teen device"),
                        platform = d.optString("platform", "android"),
                        revoked = d.optBoolean("revoked", false)
                    )
                )
            }
        }
        val dsJson = json.optJSONObject("deviceStatus")
        val remoteStatus = dsJson?.let {
            DeviceStatusSnapshot(
                accessibilityEnabled = it.optBoolean("accessibilityEnabled", false),
                notificationsEnabled = it.optBoolean("notificationsEnabled", false),
                queuedCount = it.optInt("queuedCount", 0),
                message = it.optString("reasonCode", "ok"),
                observedAt = it.optLong("observedAt", 0L),
                receivedAt = it.optLong("receivedAt", 0L),
                stale = it.optBoolean("stale", false)
            )
        }
        val evArr = json.optJSONArray("events") ?: JSONArray()
        val events = buildList {
            for (i in 0 until evArr.length()) add(parseSummary(evArr.getJSONObject(i)))
        }
        return FamilyState(
            id = json.optString("id"),
            activeTeenId = json.optString("activeTeenId", json.optString("id")),
            role = json.optString("role", "parent"),
            age = json.optString("age", "13–15"),
            parentPaired = json.optBoolean("parentPaired", false),
            teenConnected = json.optBoolean("teenConnected", false),
            policy = SafetyPolicy(
                shareUncertain = p.optBoolean("shareUncertain", true),
                cloudAnalysis = p.optBoolean("cloudAnalysis", false),
                visualAnalysis = p.optBoolean("visualAnalysis", false)
            ),
            revision = json.optInt("revision", 1),
            stateVersion = json.optInt("stateVersion", 1),
            dataGeneration = json.optInt("dataGeneration", 1),
            childApproved = json.optBoolean("childApproved", false),
            parentApproved = json.optBoolean("parentApproved", false),
            paused = json.optBoolean("paused", false),
            active = json.optBoolean("active", false),
            devices = devices,
            remoteDeviceStatus = remoteStatus,
            events = events
        )
    }

    fun parseSummary(json: JSONObject): SafetySummary = SafetySummary(
        id = json.optString("id"),
        category = json.optString("category", "uncertain"),
        label = json.optString("label", "Needs a closer look"),
        confidence = json.optString("confidence", "low"),
        summary = json.optString("summary", ""),
        advice = json.optString("advice", ""),
        parentAdvice = json.optString("parentAdvice", ""),
        source = json.optString("source", "Screen text"),
        engine = json.optString("engine", "local_ml"),
        uncertain = json.optBoolean("uncertain", false),
        status = json.optString("status", "new"),
        created = json.optLong("created", System.currentTimeMillis()),
        reviewVersion = json.optInt("reviewVersion", 1)
    )
}

