package in.kavach.pilot;

import android.accessibilityservice.AccessibilityService;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.view.Display;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Supported active-window monitoring only; never bypasses secure windows or password fields. */
public class SafetyService extends AccessibilityService {
    private static volatile SafetyService instance;
    private static volatile String message="Service not enabled";
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private long lastCapture=0,lastImage=0;
    private String lastText="";
    private boolean sending=false;
    private final Runnable tick=new Runnable(){public void run(){flush();handler.postDelayed(this,30000);}};
    static void policyChanged(){SafetyService s=instance;if(s!=null)s.handler.post(()->s.notice("Agreement updated. Check your sharing settings."));}
    static JSONObject status(Context c){JSONObject s=new JSONObject();try{s.put("enabled",instance!=null).put("message",message);synchronized(PilotStore.QUEUE_LOCK){s.put("queued",PilotStore.queue(c).length());}}catch(Exception ignored){}return s;}
    @Override protected void onServiceConnected(){instance=this;message="Ready · waiting for a shared agreement";NotificationManager n=getSystemService(NotificationManager.class);n.createNotificationChannel(new NotificationChannel("protection","Visible safety monitoring",NotificationManager.IMPORTANCE_LOW));n.createNotificationChannel(new NotificationChannel("guidance","Safety check summaries",NotificationManager.IMPORTANCE_DEFAULT));notice(message);handler.post(tick);}
    private void notice(String text){
        if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED)return;
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n=new Notification.Builder(this,"protection").setSmallIcon(R.drawable.ic_notification).setContentTitle("Kavach · visible safety pilot").setContentText(text).setContentIntent(open).setOngoing(true).build();getSystemService(NotificationManager.class).notify(1,n);
    }
    private boolean excluded(String pkg){return pkg==null||pkg.equals(getPackageName())||pkg.startsWith("com.android.systemui")||pkg.startsWith("com.android.settings")||pkg.contains("bank")||pkg.contains("authenticator")||pkg.contains("password")||pkg.contains("permissioncontroller")||pkg.contains("inputmethod");}
    @Override public void onAccessibilityEvent(AccessibilityEvent event){
        if(!PilotStore.canCapture(this)||excluded(event.getPackageName()==null?null:event.getPackageName().toString()))return;
        long now=System.currentTimeMillis();if(now-lastCapture<12000)return;
        AccessibilityNodeInfo root=getRootInActiveWindow();if(root==null)return;
        StringBuilder text=new StringBuilder();boolean[] sensitive={false};int[] budget={0};read(root,text,sensitive,budget);root.recycle();
        if(sensitive[0]){message="Sensitive field on screen · skipped";return;}
        String raw=text.toString();if(raw.length()<8||raw.equals(lastText))return;lastText=raw;lastCapture=now;
        JSONObject p=PilotStore.policy(this).optJSONObject("policy");
        if(p!=null&&p.optBoolean("visualAnalysis")&&p.optBoolean("cloudAnalysis")&&now-lastImage>60000){
            lastImage=now;takeScreenshot(Display.DEFAULT_DISPLAY,getMainExecutor(),new TakeScreenshotCallback(){
                @Override public void onSuccess(ScreenshotResult result){
                    try {
                        // Discard if user navigated to an excluded app or sensitive field during the async capture.
                        AccessibilityNodeInfo current=getRootInActiveWindow();
                        if(current==null){result.getHardwareBuffer().close();return;}
                        String pkg=current.getPackageName()==null?null:current.getPackageName().toString();
                        StringBuilder visible=new StringBuilder();boolean[] secret={false};read(current,visible,secret,new int[]{0});current.recycle();
                        if(excluded(pkg)||secret[0]||!raw.equals(visible.toString())||!PilotStore.canCapture(SafetyService.this)){result.getHardwareBuffer().close();return;}
                        Bitmap hardware=Bitmap.wrapHardwareBuffer(result.getHardwareBuffer(),result.getColorSpace());
                        if(hardware==null){result.getHardwareBuffer().close();return;}
                        Bitmap copy=hardware.copy(Bitmap.Config.ARGB_8888,false);hardware.recycle();result.getHardwareBuffer().close();
                        worker.execute(()->{try{int width=Math.min(960,copy.getWidth());Bitmap scaled=Bitmap.createScaledBitmap(copy,width,Math.max(1,copy.getHeight()*width/copy.getWidth()),true);ByteArrayOutputStream bytes=new ByteArrayOutputStream();scaled.compress(Bitmap.CompressFormat.JPEG,65,bytes);if(scaled!=copy)scaled.recycle();copy.recycle();if(bytes.size()>1400000){enqueue(raw,null);return;}enqueue(raw,new JSONObject().put("mimeType","image/jpeg").put("data",Base64.encodeToString(bytes.toByteArray(),Base64.NO_WRAP)));}catch(Exception ignored){message="Image check unavailable";}});
                    }catch(Exception e){message="Screen image unavailable";}
                }
                @Override public void onFailure(int error){message="Screen image blocked or unavailable · text only";worker.execute(()->enqueue(raw,null));}
            });
        }else worker.execute(()->enqueue(raw,null));
    }
    private void read(AccessibilityNodeInfo node,StringBuilder b,boolean[] sensitive,int[] budget){
        if(node==null||b.length()>10000||++budget[0]>400)return;
        if(node.isPassword()){sensitive[0]=true;return;}
        if(!node.isVisibleToUser())return;
        CharSequence t=node.getText();if(t!=null&&t.length()>0)b.append(t).append('\n');
        CharSequence d=node.getContentDescription();if(d!=null&&d.length()>0&&t==null)b.append(d).append('\n');
        for(int i=0;i<node.getChildCount()&&i<80;i++){AccessibilityNodeInfo child=node.getChild(i);if(child!=null){read(child,b,sensitive,budget);child.recycle();}}
    }
    private void enqueue(String text,JSONObject image){try{if(!PilotStore.canCapture(this))return;JSONObject payload=new JSONObject().put("text",text.substring(0,Math.min(11000,text.length())));if(image!=null)payload.put("image",image);PilotStore.enqueue(this,payload);message="Check queued securely";handler.post(this::flush);}catch(Exception e){message="Could not queue check";}}
    private void flush(){
        if(sending)return;sending=true;
        worker.execute(()->{
            try{
                JSONObject current=PilotStore.request(this,"/api/state","GET",null);
                if(current.optInt("_status")==401){PilotStore.prefs(this).edit().remove("queue").remove("policy").putLong("lastSync",0).apply();message="Session revoked · queue cleared";notice(message);return;}
                if(current.has("error"))throw new Exception("Server unavailable");
                PilotStore.syncPolicy(this,current);
                if(!PilotStore.canCapture(this)){message="Paused · both approvals are required";notice(message);return;}
                JSONArray q;synchronized(PilotStore.QUEUE_LOCK){q=PilotStore.queue(this);PilotStore.saveQueue(this,q);}
                if(q.length()==0){message="Monitoring supported screen text";notice(message);return;}
                // Bounded batch respects the backend rate limit. Each item is idempotent across retries.
                for(int i=0;i<Math.min(q.length(),3);i++){
                    if(instance!=this||Thread.currentThread().isInterrupted())break;
                    JSONObject item=q.getJSONObject(i);if(item.optInt("revision")!=current.optInt("revision"))continue;
                    JSONObject result=PilotStore.request(this,"/api/analysis","POST",item);
                    if(result.has("error")){message="Analysis pending · check connection and cloud permissions";break;}
                    synchronized(PilotStore.QUEUE_LOCK){JSONArray latest=PilotStore.queue(this);JSONArray remaining=new JSONArray();for(int j=0;j<latest.length();j++){JSONObject candidate=latest.getJSONObject(j);if(!item.getString("requestId").equals(candidate.optString("requestId")))remaining.put(candidate);}PilotStore.saveQueue(this,remaining);}
                    message="Check complete · summary shared";
                    if(!"clear".equals(result.optString("category")))guidance(result.optString("label"),result.optString("advice"));
                }
                notice(message);
            }catch(Exception e){message="Offline or unavailable · encrypted checks pending";notice(message);}
            finally{handler.post(()->sending=false);}
        });
    }
    private void guidance(String title,String advice){
        if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED)return;
        PendingIntent open=PendingIntent.getActivity(this,1,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        getSystemService(NotificationManager.class).notify(2,new Notification.Builder(this,"guidance").setSmallIcon(R.drawable.ic_notification).setContentTitle(title).setContentText("A safety summary is ready. Open Kavach for guidance.").setContentIntent(open).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).build());
    }
    @Override public void onInterrupt(){message="Accessibility interrupted";notice(message);}
    @Override public void onDestroy(){instance=null;handler.removeCallbacksAndMessages(null);worker.shutdownNow();getSystemService(NotificationManager.class).cancel(1);super.onDestroy();}
}
