package in.kavach.pilot;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.graphics.Insets;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.FrameLayout;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net";
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private String pendingExport="";
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        getWindow().setDecorFitsSystemWindows(false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setStatusBarContrastEnforced(false);
        getWindow().setNavigationBarColor(Color.rgb(245,247,250));
        FrameLayout frame=new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(245,247,250));
        web=new WebView(this);web.setBackgroundColor(Color.rgb(245,247,250));
        frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
        View statusBackground=new View(this);
        statusBackground.setBackgroundColor(Color.BLACK);
        statusBackground.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        frame.addView(statusBackground,new FrameLayout.LayoutParams(-1,0));
        frame.setOnApplyWindowInsetsListener((view,insets)->{
            Insets safe=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            Insets keyboard=insets.getInsets(WindowInsets.Type.ime());
            FrameLayout.LayoutParams content=(FrameLayout.LayoutParams)web.getLayoutParams();
            content.setMargins(safe.left,safe.top,safe.right,Math.max(safe.bottom,keyboard.bottom));
            web.setLayoutParams(content);
            FrameLayout.LayoutParams top=(FrameLayout.LayoutParams)statusBackground.getLayoutParams();
            top.height=safe.top;statusBackground.setLayoutParams(top);
            return WindowInsets.CONSUMED;
        });
        setContentView(frame);
        WindowInsetsController controller=getWindow().getInsetsController();
        if(controller!=null)controller.setSystemBarsAppearance(WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
        frame.requestApplyInsets();
        web.getSettings().setJavaScriptEnabled(true);web.getSettings().setDomStorageEnabled(true);web.getSettings().setAllowFileAccess(false);web.getSettings().setAllowContentAccess(false);
        web.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new Bridge(),"KavachNative");
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest r){return !r.getUrl().toString().startsWith(ORIGIN+"/");}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest r){
                Uri u=r.getUrl();String name=u.getPath();
                if(!ORIGIN.equals(u.getScheme()+"://"+u.getAuthority()) || name==null || !name.matches("/(index.html|app.js|safety.js|classifier.js|model.js|style.css|icon.svg|manifest.webmanifest|poppins-(semibold|bold)\\.ttf|OFL-Poppins\\.txt)"))return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
                try{String mime=name.endsWith(".ttf")?"font/ttf":name.endsWith(".txt")?"text/plain":name.endsWith(".js")?"text/javascript":name.endsWith(".css")?"text/css":name.endsWith(".svg")?"image/svg+xml":name.endsWith(".webmanifest")?"application/manifest+json":"text/html";return new WebResourceResponse(mime,"UTF-8",getAssets().open(name.substring(1)));}catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));}
            }
        });
        web.setWebChromeClient(new WebChromeClient(){@Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams p){if(chooser!=null)chooser.onReceiveValue(null);chooser=cb;Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.setType("image/*");i.addCategory(Intent.CATEGORY_OPENABLE);try{startActivityForResult(i,11);return true;}catch(Exception e){chooser=null;return false;}}});
        web.loadUrl(ORIGIN+"/index.html");
    }
    final class Bridge {
        @JavascriptInterface public String getConfig(){try{JSONObject c=PilotStore.config(MainActivity.this);c.put("token",PilotStore.token(MainActivity.this));return c.toString();}catch(Exception e){return "{}";}}
        @JavascriptInterface public void configure(String server,String token,String role){try{PilotStore.configure(MainActivity.this,server,token,role);}catch(Exception ignored){}}
        @JavascriptInterface public void syncPolicy(String raw){try{PilotStore.syncPolicy(MainActivity.this,new JSONObject(raw));SafetyService.policyChanged();}catch(Exception ignored){}}
        @JavascriptInterface public String status(){return SafetyService.status(MainActivity.this).toString();}
        @JavascriptInterface public void enableAppLimits(){worker.execute(()->{
            try{PilotStore.shareApps(MainActivity.this);runOnUiThread(()->web.evaluateJavascript("window.kavachNativeUpdate("+SafetyService.status(MainActivity.this)+")",null));}
            catch(Exception e){runOnUiThread(()->web.evaluateJavascript("window.kavachAppLimitError&&window.kavachAppLimitError('Could not share apps. Check the family connection.')",null));}
        });}
        @JavascriptInterface public void requestNotifications(){runOnUiThread(()->{if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},21);else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));});}
        @JavascriptInterface public void openAccessibilitySettings(){runOnUiThread(()->startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)));}
        @JavascriptInterface public void request(String id,String path,String method,String raw){worker.execute(()->{
            JSONObject result;
            try{result=PilotStore.request(MainActivity.this,path,method,raw.isEmpty()?null:new JSONObject(raw));if(result.optInt("_status")>=400)result=new JSONObject().put("error",result.optString("error","Request failed")).put("_status",result.optInt("_status"));}
            catch(Exception e){result=new JSONObject();try{result.put("error","Cannot connect to Kavach. Check the saved address and connection.");}catch(Exception ignored){}}
            final String script="window.kavachResponse("+JSONObject.quote(id)+","+result+")";runOnUiThread(()->{if(!isFinishing())web.evaluateJavascript(script,null);});
        });}
        @JavascriptInterface public void exportSummaries(String data){pendingExport=data;runOnUiThread(()->{Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.setType("application/json");i.addCategory(Intent.CATEGORY_OPENABLE);i.putExtra(Intent.EXTRA_TITLE,"kavach-safety-summaries.json");startActivityForResult(i,12);});}
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==11&&chooser!=null){
            // Read only the explicitly selected image; do not enable general content:// WebView access.
            chooser.onReceiveValue(null);chooser=null;
            if(result==RESULT_OK&&data!=null&&data.getData()!=null){final Uri uri=data.getData();worker.execute(()->{
                JSONObject selected=new JSONObject();
                try{String mime=getContentResolver().getType(uri);if(!("image/png".equals(mime)||"image/jpeg".equals(mime)||"image/webp".equals(mime)))throw new Exception("Choose a PNG, JPEG or WebP image.");
                    try(var stream=getContentResolver().openInputStream(uri)){java.io.ByteArrayOutputStream bytes=new java.io.ByteArrayOutputStream();byte[] buffer=new byte[8192];int count;while((count=stream.read(buffer))!=-1){bytes.write(buffer,0,count);if(bytes.size()>1500000)throw new Exception("Choose an image under 1.5 MB.");}selected.put("mimeType",mime).put("data",android.util.Base64.encodeToString(bytes.toByteArray(),android.util.Base64.NO_WRAP));}
                }catch(Exception e){try{selected=new JSONObject().put("error",e.getMessage()==null?"The image could not be opened.":e.getMessage());}catch(Exception ignored){}}
                final String script="window.kavachImage("+selected+")";runOnUiThread(()->{if(!isFinishing())web.evaluateJavascript(script,null);});
            });}
        }
        if(request==12&&result==RESULT_OK&&data!=null){try(var stream=getContentResolver().openOutputStream(data.getData())){stream.write(pendingExport.getBytes(StandardCharsets.UTF_8));}catch(Exception ignored){}pendingExport="";}
    }
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){super.onRequestPermissionsResult(request,permissions,results);if(web!=null)web.evaluateJavascript("window.kavachNativeUpdate&&window.kavachNativeUpdate("+SafetyService.status(this)+")",null);}
    @Override protected void onResume(){super.onResume();if(web!=null)web.evaluateJavascript("window.kavachNativeUpdate&&window.kavachNativeUpdate("+SafetyService.status(this)+")",null);}
    @Override public void onBackPressed(){web.evaluateJavascript("window.kavachBack ? window.kavachBack() : false",value->{if(!"true".equals(value))MainActivity.super.onBackPressed();});}
    @Override protected void onDestroy(){worker.shutdownNow();if(chooser!=null)chooser.onReceiveValue(null);if(web!=null){web.removeJavascriptInterface("KavachNative");web.destroy();}super.onDestroy();}
}
