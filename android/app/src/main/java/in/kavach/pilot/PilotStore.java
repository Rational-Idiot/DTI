package in.kavach.pilot;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Private device storage. Pending captured content is encrypted using a non-exportable Android Keystore key. */
final class PilotStore {
    private static final String KEY = "kavach_offline_v1";
    static final Object QUEUE_LOCK = new Object();
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("kavach", Context.MODE_PRIVATE); }
    static JSONObject config(Context c) throws Exception {
        SharedPreferences p = prefs(c);
        return new JSONObject().put("server", (BuildConfig.SERVICE_ORIGIN.isEmpty() ? p.getString("server", "http://10.0.2.2:8787") : BuildConfig.SERVICE_ORIGIN)).put("managedService", !BuildConfig.SERVICE_ORIGIN.isEmpty()).put("token",p.getString("token", "")).put("role",p.getString("role","child"));
    }
    static String token(Context c) throws Exception {
        String value = prefs(c).getString("token", "");
        return value.isEmpty() ? "" : decrypt(value);
    }
    static void configure(Context c, String server, String token, String role) throws Exception {
        URI uri = new URI(server);
        if (!("https".equals(uri.getScheme()) || (BuildConfig.DEBUG && "http".equals(uri.getScheme()))) || uri.getHost() == null || uri.getUserInfo() != null || (uri.getPath() != null && !uri.getPath().isEmpty() && !uri.getPath().equals("/")) || uri.getQuery() != null || uri.getFragment() != null) throw new Exception("Enter a valid server origin. Release builds require HTTPS.");
        boolean changed = !token.equals(token(c)) || !server.equals(prefs(c).getString("server", ""));
        SharedPreferences.Editor e = prefs(c).edit().putString("server",server).putString("token",token.isEmpty()?"":encrypt(token)).putString("role",role);
        if (!server.equals(prefs(c).getString("server", ""))) e.remove("accountCookie").remove("accountCsrf");
        if (changed) e.remove("appLimits").remove("queue").remove("policy").putLong("lastSync",0);
        e.apply();
    }
    static void syncPolicy(Context c, JSONObject state) throws Exception {
        synchronized (QUEUE_LOCK) {
            boolean active = state.optBoolean("active");
            String oldAge=policy(c).optString("age");
            if(!oldAge.equals(state.optString("age")))prefs(c).edit().remove("appLimits").apply();
            int oldRevision = new JSONObject(prefs(c).getString("policy", "{}")).optInt("revision",-1);
            SharedPreferences.Editor e = prefs(c).edit().putString("policy", state.toString()).putLong("lastSync",System.currentTimeMillis());
            if (!active || (oldRevision != -1 && oldRevision != state.optInt("revision"))) e.remove("queue");
            e.apply();
        }
    }
    static JSONObject policy(Context c) {
        try {return new JSONObject(prefs(c).getString("policy", "{}"));} catch(Exception e) {return new JSONObject();}
    }
    static boolean young(JSONObject state){return "6–9".equals(state.optString("age"))||"10–12".equals(state.optString("age"));}
    static boolean eligibleApp(Context c,String pkg){
        try{
            android.content.pm.ApplicationInfo info=c.getPackageManager().getApplicationInfo(pkg,0);
            return !pkg.equals(c.getPackageName())&&(info.flags&(android.content.pm.ApplicationInfo.FLAG_SYSTEM|android.content.pm.ApplicationInfo.FLAG_UPDATED_SYSTEM_APP))==0&&c.getPackageManager().getLaunchIntentForPackage(pkg)!=null;
        }catch(Exception ignored){return false;}
    }
    static JSONObject shareApps(Context c) throws Exception{
        JSONObject family=policy(c);
        if(!young(family)||!family.optBoolean("parentPaired")||!"child".equals(prefs(c).getString("role","")))throw new Exception("Connect a child aged 6–12 first.");
        android.content.Intent query=new android.content.Intent(android.content.Intent.ACTION_MAIN).addCategory(android.content.Intent.CATEGORY_LAUNCHER);
        JSONArray apps=new JSONArray();java.util.HashSet<String> seen=new java.util.HashSet<>();
        for(android.content.pm.ResolveInfo app:c.getPackageManager().queryIntentActivities(query,0)){
            String pkg=app.activityInfo.packageName;
            if(apps.length()<200&&eligibleApp(c,pkg)&&seen.add(pkg)){
                String label=String.valueOf(app.loadLabel(c.getPackageManager()));
                apps.put(new JSONObject().put("package",pkg).put("label",label.substring(0,Math.min(80,label.length()))));
            }
        }
        JSONObject result=request(c,"/api/apps","POST",new JSONObject().put("apps",apps));
        if(result.has("error"))throw new Exception("Could not share apps. Check the family connection.");
        syncPolicy(c,result);prefs(c).edit().putBoolean("appLimits",true).apply();return result;
    }
    static boolean shouldRedirect(Context c,String pkg){
        JSONObject state=policy(c);
        if(!c.getSystemService(android.app.NotificationManager.class).areNotificationsEnabled()||!prefs(c).getBoolean("appLimits",false)||!young(state)||!state.optBoolean("parentPaired")||!"child".equals(prefs(c).getString("role",""))||System.currentTimeMillis()-prefs(c).getLong("lastSync",0)>=24*60*60*1000L||!eligibleApp(c,pkg))return false;
        // Never redirect launchers, dialers or accessibility services, including downloaded replacements.
        android.content.Intent home=new android.content.Intent(android.content.Intent.ACTION_MAIN).addCategory(android.content.Intent.CATEGORY_HOME);
        for(android.content.pm.ResolveInfo app:c.getPackageManager().queryIntentActivities(home,0))if(pkg.equals(app.activityInfo.packageName))return false;
        String dialer=c.getSystemService(android.telecom.TelecomManager.class).getDefaultDialerPackage();if(pkg.equals(dialer))return false;
        for(android.accessibilityservice.AccessibilityServiceInfo service:c.getSystemService(android.view.accessibility.AccessibilityManager.class).getInstalledAccessibilityServiceList())if(pkg.equals(service.getResolveInfo().serviceInfo.packageName))return false;
        JSONArray rules=state.optJSONArray("managedApps");if(rules==null)return false;
        for(int i=0;i<rules.length();i++){JSONObject rule=rules.optJSONObject(i);if(rule!=null&&pkg.equals(rule.optString("package"))&&rule.optBoolean("blocked"))return true;}
        return false;
    }
    static boolean canCapture(Context c) {
        // Offline consent lease is deliberately bounded. Revalidate before every upload.
        android.app.NotificationManager notifications=c.getSystemService(android.app.NotificationManager.class);
        android.app.NotificationChannel channel=notifications.getNotificationChannel("protection");
        return notifications.areNotificationsEnabled() && channel!=null && channel.getImportance()!=android.app.NotificationManager.IMPORTANCE_NONE && "child".equals(prefs(c).getString("role","")) && policy(c).optBoolean("active") && System.currentTimeMillis()-prefs(c).getLong("lastSync",0)<24*60*60*1000L;
    }
    static SecretKey key() throws Exception {
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
        if(store.containsAlias(KEY))return ((KeyStore.SecretKeyEntry)store.getEntry(KEY,null)).getSecretKey();
        KeyGenerator generator=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }
    static String encrypt(String value) throws Exception {
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key());
        return Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);
    }
    static String decrypt(String value) throws Exception {
        String[] parts=value.split(":",2);Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(parts[0],Base64.NO_WRAP)));
        return new String(cipher.doFinal(Base64.decode(parts[1],Base64.NO_WRAP)),StandardCharsets.UTF_8);
    }
    static JSONArray queue(Context c) throws Exception {
        String raw=prefs(c).getString("queue","");JSONArray result=new JSONArray();
        if(raw.isEmpty())return result;
        JSONArray list=new JSONArray(decrypt(raw));long cutoff=System.currentTimeMillis()-86400000L;
        for(int i=0;i<list.length();i++){JSONObject item=list.getJSONObject(i);if(item.optLong("queuedAt")>cutoff)result.put(item);}
        return result;
    }
    static void saveQueue(Context c,JSONArray list) throws Exception {prefs(c).edit().putString("queue",encrypt(list.toString())).apply();}
    static void enqueue(Context c,JSONObject payload) throws Exception {
        synchronized(QUEUE_LOCK){JSONArray q=queue(c);while(q.length()>=25)q.remove(0);payload.put("queuedAt",System.currentTimeMillis()).put("requestId",UUID.randomUUID().toString()).put("revision",policy(c).optInt("revision"));q.put(payload);while(q.length()>1&&q.toString().getBytes(StandardCharsets.UTF_8).length>8000000)q.remove(0);saveQueue(c,q);}
    }
    static JSONObject request(Context c,String path,String method,JSONObject body) throws Exception {
        if(!path.matches("/api/apps(/[a-zA-Z0-9_.]{3,180})?")&&!path.matches("/api/v1/(accounts|sessions|sessions/(current|[a-zA-Z0-9_-]{1,80})|recovery|me)")&&!path.matches("/api/[a-z/]+")&&!path.matches("/api/events/[a-zA-Z0-9_-]{1,80}/review"))throw new Exception("Invalid API path");
        String base=config(c).getString("server");
        HttpURLConnection connection=(HttpURLConnection)new URI(base+path).toURL().openConnection();
        try {
            connection.setConnectTimeout(8000);connection.setReadTimeout(35000);connection.setInstanceFollowRedirects(false);connection.setRequestMethod(method);
            connection.setRequestProperty("Content-Type","application/json");String bearer=token(c);if(!bearer.isEmpty())connection.setRequestProperty("Authorization","Bearer "+bearer);
            connection.setRequestProperty("Origin",base);
            if(bearer.isEmpty()){
                String cookie=prefs(c).getString("accountCookie","");
                if(!cookie.isEmpty())connection.setRequestProperty("Cookie",decrypt(cookie));
                String csrf=prefs(c).getString("accountCsrf","");
                if(!csrf.isEmpty())connection.setRequestProperty("X-CSRF-Token",decrypt(csrf));
            }
            if(body!=null){connection.setDoOutput(true);try(var stream=connection.getOutputStream()){stream.write(body.toString().getBytes(StandardCharsets.UTF_8));}}
            int code=connection.getResponseCode();var stream=code<400?connection.getInputStream():connection.getErrorStream();
            if(stream==null)throw new Exception("Server unavailable ("+code+")");
            String raw;try(stream){java.io.ByteArrayOutputStream bytes=new java.io.ByteArrayOutputStream();byte[] buffer=new byte[8192];int count;while((count=stream.read(buffer))!=-1){bytes.write(buffer,0,count);if(bytes.size()>2000000)throw new Exception("Server response too large");}raw=bytes.toString(StandardCharsets.UTF_8.name());}
            JSONObject result=new JSONObject(raw);
            if(code<400){
                String cookie=connection.getHeaderField("Set-Cookie");
                if(cookie!=null&&cookie.startsWith("kavach_session="))prefs(c).edit().putString("accountCookie",encrypt(cookie.split(";",2)[0])).apply();
                if(result.has("csrfToken"))prefs(c).edit().putString("accountCsrf",encrypt(result.getString("csrfToken"))).apply();
                if(path.equals("/api/v1/sessions/current")&&method.equals("DELETE"))prefs(c).edit().remove("accountCookie").remove("accountCsrf").apply();
            }
            result.put("_status",code);return result;
        } finally {connection.disconnect();}
    }
}
