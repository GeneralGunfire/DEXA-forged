package za.dexa.team;

import android.app.Activity;
import android.app.DownloadManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.AudioManager;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.lang.reflect.Constructor;
import java.util.ArrayList;

/** DEXA Team: the app's files come from inside the APK; only data and calls go over the network. */
public class MainActivity extends Activity {
    private static final String HOST = "app.team.local";
    private static final int PICK = 1, PERMS = 2;
    private static final String CHANNEL = "dexa_team";
    private WebView web;
    private ValueCallback<Uri[]> picking;
    private PermissionRequest waiting;
    private volatile boolean background = false;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0F0F0F"));
        setContentView(web);
        makeChannel();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "DexaNative");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                return HOST.equals(u.getHost()) ? asset(u.getPath()) : null;
            }

            // API 24+ signature (newer than the compile jar, so no @Override); minSdk is 26
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                open(u);
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest req) {
                runOnUiThread(new Runnable() {
                    @Override public void run() { grant(req); }
                });
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picking != null) picking.onReceiveValue(null);
                picking = cb;
                Intent i = p.createIntent();
                String[] types = p.getAcceptTypes();
                i.setType(types.length == 1 && types[0].length() > 0 && !types[0].contains(",") ? types[0] : "*/*");
                if (types.length > 0 && types[0].contains("image")) i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "video/*"});
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { picking = null; return false; }
                return true;
            }
        });

        tellNetwork();
        if (state == null || web.restoreState(state) == null) web.loadUrl("https://" + HOST + "/");
        askFirst();
    }

    /* ---------- camera, microphone and notifications ---------- */
    private void askFirst() {
        ArrayList<String> need = new ArrayList<String>();
        if (checkSelfPermission("android.permission.RECORD_AUDIO") != PackageManager.PERMISSION_GRANTED) need.add("android.permission.RECORD_AUDIO");
        if (checkSelfPermission("android.permission.CAMERA") != PackageManager.PERMISSION_GRANTED) need.add("android.permission.CAMERA");
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) need.add("android.permission.POST_NOTIFICATIONS");
        if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), PERMS);
    }

    private void grant(PermissionRequest req) {
        ArrayList<String> android = new ArrayList<String>();
        for (String r : req.getResources()) {
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && checkSelfPermission("android.permission.RECORD_AUDIO") != PackageManager.PERMISSION_GRANTED) android.add("android.permission.RECORD_AUDIO");
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && checkSelfPermission("android.permission.CAMERA") != PackageManager.PERMISSION_GRANTED) android.add("android.permission.CAMERA");
        }
        if (android.isEmpty()) { req.grant(req.getResources()); return; }
        waiting = req;
        requestPermissions(android.toArray(new String[0]), PERMS);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        if (code != PERMS || waiting == null) return;
        ArrayList<String> ok = new ArrayList<String>();
        for (String r : waiting.getResources()) {
            String p = PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) ? "android.permission.RECORD_AUDIO"
                    : PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) ? "android.permission.CAMERA" : null;
            if (p != null && checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED) ok.add(r);
        }
        if (ok.isEmpty()) waiting.deny(); else waiting.grant(ok.toArray(new String[0]));
        waiting = null;
    }

    /** Notification channels arrived in Android 8; the build library is older, so they are reached by name. */
    private void makeChannel() {
        try {
            Class<?> c = Class.forName("android.app.NotificationChannel");
            Constructor<?> k = c.getConstructor(String.class, CharSequence.class, int.class);
            Object ch = k.newInstance(CHANNEL, "Messages and calls", 4 /* IMPORTANCE_HIGH */);
            c.getMethod("enableVibration", boolean.class).invoke(ch, true);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            nm.getClass().getMethod("createNotificationChannel", c).invoke(nm, ch);
        } catch (Exception ignored) { }
    }

    private void showNotification(int id, String title, String body) {
        try {
            Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent pi = PendingIntent.getActivity(this, id, open, PendingIntent.FLAG_UPDATE_CURRENT | 0x04000000 /* IMMUTABLE */);
            Notification.Builder b = (Notification.Builder) Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(this, CHANNEL);
            b.setSmallIcon(R.drawable.ic_note).setContentTitle(title).setContentText(body).setAutoCancel(true).setContentIntent(pi)
             .setCategory(id == 3 ? Notification.CATEGORY_CALL : Notification.CATEGORY_MESSAGE).setColor(Color.parseColor("#3B82F6"));
            if (id == 3) b.setFullScreenIntent(pi, true);
            ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).notify(id, b.build());
        } catch (Exception ignored) { }
    }

    private class Bridge {
        @JavascriptInterface public void notify(final int id, final String title, final String body) {
            runOnUiThread(new Runnable() { @Override public void run() { showNotification(id, title, body); } });
        }
        @JavascriptInterface public boolean inBackground() { return background; }
        @JavascriptInterface public void keepAwake(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                    if (on) {
                        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                        am.setMode(AudioManager.MODE_IN_COMMUNICATION);
                        am.setSpeakerphoneOn(true);
                        setVolumeControlStream(AudioManager.STREAM_VOICE_CALL);
                    } else {
                        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                        am.setSpeakerphoneOn(false);
                        am.setMode(AudioManager.MODE_NORMAL);
                        setVolumeControlStream(AudioManager.USE_DEFAULT_STREAM_TYPE);
                        ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).cancel(3);
                    }
                }
            });
        }
        @JavascriptInterface public void setSpeaker(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override public void run() { ((AudioManager) getSystemService(Context.AUDIO_SERVICE)).setSpeakerphoneOn(on); }
            });
        }
    }

    /* ---------- files and links ---------- */
    private WebResourceResponse asset(String path) {
        String p = path == null ? "" : path.replaceFirst("^/+", "");
        if (p.isEmpty() || !p.substring(p.lastIndexOf('/') + 1).contains(".")) p = "index.html";
        try {
            InputStream in = getAssets().open(p);
            String type = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css"
                    : p.endsWith(".png") ? "image/png" : p.endsWith(".svg") ? "image/svg+xml" : p.endsWith(".webmanifest") ? "application/manifest+json"
                    : "application/octet-stream";
            return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, in);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
        }
    }

    private void open(Uri u) {
        String scheme = u.getScheme();
        try {
            if ("tel".equals(scheme)) { startActivity(new Intent(Intent.ACTION_DIAL, u)); return; }
            if (!"https".equals(scheme) && !"http".equals(scheme) && !"mailto".equals(scheme)) return;
            String name = u.isHierarchical() ? u.getQueryParameter("download") : null;
            if (name != null && Build.VERSION.SDK_INT >= 29) {
                name = name.replaceAll("[\\\\/:*?\"<>|]", "_");
                DownloadManager.Request q = new DownloadManager.Request(u);
                q.setTitle(name);
                q.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                q.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
                ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(q);
                Toast.makeText(this, "Saving to Downloads: " + name, Toast.LENGTH_SHORT).show();
            } else {
                startActivity(new Intent(Intent.ACTION_VIEW, u));
            }
        } catch (Exception e) {
            Toast.makeText(this, "Could not open that.", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code != PICK || picking == null) return;
        Uri[] out = null;
        if (result == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                out = new Uri[data.getClipData().getItemCount()];
                for (int i = 0; i < out.length; i++) out[i] = data.getClipData().getItemAt(i).getUri();
            } else if (data.getData() != null) out = new Uri[]{data.getData()};
        }
        picking.onReceiveValue(out);
        picking = null;
    }

    private void tellNetwork() {
        NetworkInfo n = ((ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).getActiveNetworkInfo();
        web.setNetworkAvailable(n != null && n.isConnected());
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.__dexaBack ? window.__dexaBack() : false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) { if (!"true".equals(r)) moveTaskToBack(true); }
        });
    }

    // The page keeps running when the app is put aside, so calls continue and new calls still ring.
    @Override protected void onPause() { super.onPause(); background = true; }
    @Override protected void onResume() {
        super.onResume(); background = false; tellNetwork();
        ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).cancelAll();
    }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
}
