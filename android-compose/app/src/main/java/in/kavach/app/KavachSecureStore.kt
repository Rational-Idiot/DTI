package `in`.kavach.app

import android.app.NotificationManager
import android.content.Context
import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.net.URI
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Device-local secure storage backed by Android Keystore AES-GCM.
 * Bounded offline queue: max 25 items, 8 MB total, 24-hour TTL.
 */
object KavachSecureStore {
    private const val KEY_ALIAS = "kavach_offline_v1"
    private const val PREFS_NAME = "kavach_compose"
    val QUEUE_LOCK = Any()

    private fun prefs(context: Context): SharedPreferences =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun serverUrl(context: Context): String =
        prefs(context).getString("server", "http://10.0.2.2:8787") ?: "http://10.0.2.2:8787"

    fun deviceId(context: Context): String =
        prefs(context).getString("deviceId", "") ?: ""

    fun teenId(context: Context): String =
        prefs(context).getString("teenId", "") ?: ""

    fun role(context: Context): String =
        prefs(context).getString("role", "child") ?: "child"

    fun nextStatusVersion(context: Context): Int {
        val next = prefs(context).getInt("statusVersion", 0) + 1
        prefs(context).edit().putInt("statusVersion", next).apply()
        return next
    }

    fun token(context: Context): String {
        val encrypted = prefs(context).getString("token", "") ?: ""
        if (encrypted.isEmpty()) return ""
        return runCatching { decrypt(encrypted) }.getOrDefault("")
    }

    fun saveSession(
        context: Context,
        server: String,
        token: String,
        role: String,
        deviceId: String = "",
        teenId: String = ""
    ) {
        val uri = URI(server.trim())
        val validScheme = "https" == uri.scheme || (BuildConfig.DEBUG && "http" == uri.scheme)
        require(validScheme && uri.host != null && uri.userInfo == null && uri.query == null && uri.fragment == null) {
            "Enter a valid server origin. Release builds require HTTPS."
        }
        val cleanOrigin = "${uri.scheme}://${uri.authority}"
        val changed = token != token(context) || cleanOrigin != serverUrl(context)
        val editor = prefs(context).edit()
            .putString("server", cleanOrigin)
            .putString("token", if (token.isEmpty()) "" else encrypt(token))
            .putString("role", role)
            .putString("deviceId", deviceId)
            .putString("teenId", teenId)
        if (changed) {
            editor.remove("queue").remove("policy").putLong("lastSync", 0L).putInt("statusVersion", 0)
        }
        editor.apply()
    }

    fun clearSession(context: Context) {
        prefs(context).edit()
            .remove("token")
            .remove("deviceId")
            .remove("teenId")
            .remove("queue")
            .remove("policy")
            .putLong("lastSync", 0L)
            .apply()
    }

    fun syncPolicy(context: Context, stateJson: JSONObject) {
        synchronized(QUEUE_LOCK) {
            val active = stateJson.optBoolean("active", false)
            val oldRev = runCatching {
                JSONObject(prefs(context).getString("policy", "{}") ?: "{}").optInt("revision", -1)
            }.getOrDefault(-1)
            val newRev = stateJson.optInt("revision", -1)
            val editor = prefs(context).edit()
                .putString("policy", stateJson.toString())
                .putLong("lastSync", System.currentTimeMillis())
            if (!active || (oldRev != -1 && oldRev != newRev)) {
                editor.remove("queue")
            }
            editor.apply()
        }
    }

    fun cachedPolicyJson(context: Context): JSONObject =
        runCatching { JSONObject(prefs(context).getString("policy", "{}") ?: "{}") }.getOrDefault(JSONObject())

    fun canCapture(context: Context): Boolean {
        val nm = context.getSystemService(NotificationManager::class.java)
        val channel = nm.getNotificationChannel("protection")
        val notifOk = nm.areNotificationsEnabled() && channel != null && channel.importance != NotificationManager.IMPORTANCE_NONE
        val leaseFresh = System.currentTimeMillis() - prefs(context).getLong("lastSync", 0L) < 24 * 60 * 60 * 1000L
        return notifOk && role(context) == "child" && cachedPolicyJson(context).optBoolean("active", false) && leaseFresh
    }

    fun queue(context: Context): JSONArray {
        val raw = prefs(context).getString("queue", "") ?: ""
        if (raw.isEmpty()) return JSONArray()
        val list = runCatching { JSONArray(decrypt(raw)) }.getOrDefault(JSONArray())
        val cutoff = System.currentTimeMillis() - 86_400_000L
        val result = JSONArray()
        for (i in 0 until list.length()) {
            val item = list.getJSONObject(i)
            if (item.optLong("queuedAt", 0L) > cutoff) result.put(item)
        }
        return result
    }

    fun saveQueue(context: Context, list: JSONArray) {
        prefs(context).edit().putString("queue", encrypt(list.toString())).apply()
    }

    fun enqueue(context: Context, payload: JSONObject) {
        synchronized(QUEUE_LOCK) {
            val q = queue(context)
            while (q.length() >= 25) q.remove(0)
            val cached = cachedPolicyJson(context)
            payload.put("queuedAt", System.currentTimeMillis())
                .put("requestId", UUID.randomUUID().toString())
                .put("revision", cached.optInt("revision", 1))
                .put("dataGeneration", cached.optInt("dataGeneration", 1))
            q.put(payload)
            while (q.length() > 1 && q.toString().toByteArray(StandardCharsets.UTF_8).size > 8_000_000) {
                q.remove(0)
            }
            saveQueue(context, q)
        }
    }

    private fun secretKey(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        if (store.containsAlias(KEY_ALIAS)) {
            return (store.getEntry(KEY_ALIAS, null) as KeyStore.SecretKeyEntry).secretKey
        }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(
            KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build()
        )
        return generator.generateKey()
    }

    private fun encrypt(value: String): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, secretKey()) }
        val iv = Base64.encodeToString(cipher.iv, Base64.NO_WRAP)
        val body = Base64.encodeToString(cipher.doFinal(value.toByteArray(StandardCharsets.UTF_8)), Base64.NO_WRAP)
        return "$iv:$body"
    }

    private fun decrypt(value: String): String {
        val parts = value.split(":", limit = 2)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, secretKey(), GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)))
        return String(cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)), StandardCharsets.UTF_8)
    }
}

