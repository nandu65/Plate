package com.bokkalodiet.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

public class MainActivity extends Activity implements SensorEventListener {
    private static final int FILE_CHOOSER_REQ = 101;
    private static final int CAMERA_PERM_REQ = 102;
    private static final int STEPS_PERM_REQ = 104;
    private static final int FIXED_PORT = 27182;

    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraPhotoUri;
    private ServerSocket serverSocket;
    private volatile boolean running = true;
    private int port;
    private SensorManager sensorManager;
    private Sensor stepSensor;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        startLocalServer();

        webView = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xFFF3EFE6);
        root.addView(webView);
        setContentView(root);

        if (Build.VERSION.SDK_INT >= 20) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                if (Build.VERSION.SDK_INT >= 30) {
                    android.graphics.Insets sb = insets.getInsets(WindowInsets.Type.systemBars());
                    v.setPadding(sb.left, sb.top, sb.right, sb.bottom);
                } else {
                    v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
                }
                return insets;
            });
        }

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        webView.clearCache(true);

        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith("http://127.0.0.1")) return false;
                return false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                // Intercept blob: downloads so Excel (.xls), CSV, and JSON backups save to Downloads
                view.evaluateJavascript(
                    "(function(){" +
                    "  if(window.__bkHooked)return; window.__bkHooked=true;" +
                    "  var origClick=HTMLAnchorElement.prototype.click;" +
                    "  HTMLAnchorElement.prototype.click=function(){" +
                    "    var u=this.href||'', n=this.download||'export.dat';" +
                    "    if(u.startsWith('blob:')){" +
                    "      fetch(u).then(function(r){return r.blob()}).then(function(b){" +
                    "        var rd=new FileReader();" +
                    "        rd.onloadend=function(){var res=rd.result||''; var idx=res.indexOf(','); if(idx>=0) AndroidBridge.saveFile(n, res.slice(idx+1), b.type||'application/octet-stream');};" +
                    "        rd.readAsDataURL(b);" +
                    "      }); return;" +
                    "    }" +
                    "    return origClick.apply(this, arguments);" +
                    "  };" +
                    "})();", null
                );
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public Bitmap getDefaultVideoPoster() {
                return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                cameraPhotoUri = null;

                boolean capture = params != null && params.isCaptureEnabled();
                if (capture && Build.VERSION.SDK_INT >= 23 &&
                    checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA_PERM_REQ);
                }

                Intent pickIntent = new Intent(Intent.ACTION_GET_CONTENT);
                pickIntent.addCategory(Intent.CATEGORY_OPENABLE);
                String[] types = params != null ? params.getAcceptTypes() : null;
                String mime = (types != null && types.length > 0 && !types[0].isEmpty()) ? types[0] : "*/*";
                pickIntent.setType(mime.contains(",") ? "*/*" : mime);

                Intent chooser = Intent.createChooser(pickIntent, "Choose file");
                if (mime.startsWith("image") || capture) {
                    try {
                        ContentValues cv = new ContentValues();
                        cv.put(MediaStore.Images.Media.DISPLAY_NAME, "bokkalo_" + System.currentTimeMillis() + ".jpg");
                        cv.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                        cameraPhotoUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                        if (cameraPhotoUri != null) {
                            Intent camIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                            camIntent.putExtra(MediaStore.EXTRA_OUTPUT, cameraPhotoUri);
                            chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camIntent});
                        }
                    } catch (Exception ignored) {}
                }

                try {
                    startActivityForResult(chooser, FILE_CHOOSER_REQ);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });

        webView.setDownloadListener((url, ua, cd, mime, len) -> {
            Toast.makeText(this, "Preparing download...", Toast.LENGTH_SHORT).show();
        });

        webView.loadUrl("http://127.0.0.1:" + port + "/index.html");
        initStepSensor();
    }

    private void initStepSensor() {
        if (Build.VERSION.SDK_INT >= 29 &&
            checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.ACTIVITY_RECOGNITION}, STEPS_PERM_REQ);
            return;
        }
        sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            stepSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            if (stepSensor != null) {
                sensorManager.registerListener(this, stepSensor, SensorManager.SENSOR_DELAY_NORMAL);
            }
        }
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event.sensor.getType() != Sensor.TYPE_STEP_COUNTER) return;
        int rawTotal = Math.round(event.values[0]);
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        SharedPreferences sp = getSharedPreferences("bokkalo_steps", Context.MODE_PRIVATE);
        String savedDate = sp.getString("date", "");
        int base = sp.getInt("base", -1);
        int savedSteps = sp.getInt("steps", 0);

        if (!today.equals(savedDate) || base < 0) {
            sp.edit().putString("date", today).putInt("base", rawTotal).putInt("steps", 0).apply();
        } else if (rawTotal < base) {
            // Device rebooted: keep today's accumulated steps and reset base
            int newBase = Math.max(0, rawTotal - savedSteps);
            sp.edit().putInt("base", newBase).putInt("steps", Math.max(savedSteps, rawTotal)).apply();
        } else {
            int todaySteps = Math.max(0, rawTotal - base);
            sp.edit().putInt("steps", todaySteps).apply();
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] grants) {
        super.onRequestPermissionsResult(req, perms, grants);
        if (req == STEPS_PERM_REQ && grants.length > 0 && grants[0] == PackageManager.PERMISSION_GRANTED) {
            initStepSensor();
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == FILE_CHOOSER_REQ && fileCallback != null) {
            Uri[] result = null;
            if (res == Activity.RESULT_OK) {
                if (data != null && data.getData() != null) {
                    result = new Uri[]{data.getData()};
                } else if (cameraPhotoUri != null) {
                    result = new Uri[]{cameraPhotoUri};
                }
            }
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        running = false;
        if (sensorManager != null) sensorManager.unregisterListener(this);
        try { if (serverSocket != null) serverSocket.close(); } catch (Exception ignored) {}
        super.onDestroy();
    }

    private class AndroidBridge {
        @JavascriptInterface
        public void saveFile(String filename, String base64Data, String mimeType) {
            try {
                byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Downloads.DISPLAY_NAME, filename);
                    cv.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                    cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (uri != null) {
                        try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                            os.write(bytes);
                        }
                    }
                } else {
                    File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    if (!dir.exists()) dir.mkdirs();
                    try (FileOutputStream fos = new FileOutputStream(new File(dir, filename))) {
                        fos.write(bytes);
                    }
                }
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Saved to Downloads: " + filename, Toast.LENGTH_LONG).show());
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Save failed: " + e.getMessage(), Toast.LENGTH_LONG).show());
            }
        }

        @JavascriptInterface
        public void scheduleReminder(int id, int hour, int minute, String msg, String base64Audio) {
            try {
                if (Build.VERSION.SDK_INT >= 33 &&
                    checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 103);
                }
                String audioPath = "";
                if (base64Audio != null && !base64Audio.isEmpty()) {
                    File f = new File(getFilesDir(), "rem_" + id + ".aud");
                    try (FileOutputStream fos = new FileOutputStream(f)) {
                        fos.write(Base64.decode(base64Audio, Base64.DEFAULT));
                    }
                    audioPath = f.getAbsolutePath();
                }
                Calendar cal = Calendar.getInstance();
                cal.set(Calendar.HOUR_OF_DAY, hour);
                cal.set(Calendar.MINUTE, minute);
                cal.set(Calendar.SECOND, 0);
                if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
                    cal.add(Calendar.DAY_OF_YEAR, 1);
                }
                Intent intent = new Intent(MainActivity.this, ReminderReceiver.class);
                intent.setAction("com.bokkalodiet.REMINDER_" + id);
                intent.putExtra("id", id);
                intent.putExtra("msg", msg);
                intent.putExtra("audioPath", audioPath);
                int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
                PendingIntent pi = PendingIntent.getBroadcast(MainActivity.this, id, intent, flags);
                AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
                if (am != null) {
                    if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi);
                    else am.set(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi);
                }
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Reminder set for " + String.format(Locale.US, "%02d:%02d", hour, minute), Toast.LENGTH_SHORT).show());
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Reminder failed: " + e.getMessage(), Toast.LENGTH_SHORT).show());
            }
        }

        @JavascriptInterface
        public void cancelReminder(int id) {
            try {
                Intent intent = new Intent(MainActivity.this, ReminderReceiver.class);
                intent.setAction("com.bokkalodiet.REMINDER_" + id);
                int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
                PendingIntent pi = PendingIntent.getBroadcast(MainActivity.this, id, intent, flags);
                AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
                if (am != null) am.cancel(pi);
                File f = new File(getFilesDir(), "rem_" + id + ".aud");
                if (f.exists()) f.delete();
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void updateWidget(int remKcal, int waterMl) {
            SharedPreferences sp = getSharedPreferences("bokkalo_widget", Context.MODE_PRIVATE);
            sp.edit().putInt("remKcal", remKcal).putInt("waterMl", waterMl).apply();
            BokkaloWidget.updateAll(MainActivity.this);
        }

        @JavascriptInterface
        public int consumeWidgetWater() {
            SharedPreferences sp = getSharedPreferences("bokkalo_widget", Context.MODE_PRIVATE);
            int p = sp.getInt("pendingWaterMl", 0);
            if (p > 0) sp.edit().putInt("pendingWaterMl", 0).apply();
            return p;
        }

        @JavascriptInterface
        public int getTodaySteps() {
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            SharedPreferences sp = getSharedPreferences("bokkalo_steps", Context.MODE_PRIVATE);
            if (!today.equals(sp.getString("date", ""))) return 0;
            return sp.getInt("steps", 0);
        }

        @JavascriptInterface
        public boolean hasStepPermission() {
            return Build.VERSION.SDK_INT < 29 ||
                checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void requestStepPermission() {
            if (Build.VERSION.SDK_INT >= 29 &&
                checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{Manifest.permission.ACTIVITY_RECOGNITION}, STEPS_PERM_REQ);
            } else {
                runOnUiThread(() -> initStepSensor());
            }
        }
    }

    private void startLocalServer() {
        try {
            for (int p = FIXED_PORT; p < FIXED_PORT + 10; p++) {
                try {
                    serverSocket = new ServerSocket(p, 32, InetAddress.getByName("127.0.0.1"));
                    port = p;
                    break;
                } catch (Exception ignored) {}
            }
            if (serverSocket == null) {
                serverSocket = new ServerSocket(0, 32, InetAddress.getByName("127.0.0.1"));
                port = serverSocket.getLocalPort();
            }
            Thread t = new Thread(() -> {
                while (running) {
                    try {
                        Socket client = serverSocket.accept();
                        new Thread(() -> handleClient(client)).start();
                    } catch (Exception ignored) {
                        if (!running) break;
                    }
                }
            });
            t.setDaemon(true);
            t.start();
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    private void handleClient(Socket s) {
        try (Socket socket = s) {
            BufferedReader in = new BufferedReader(new InputStreamReader(socket.getInputStream()));
            String reqLine = in.readLine();
            if (reqLine == null || reqLine.isEmpty()) return;

            String rangeHeader = null;
            String line;
            while ((line = in.readLine()) != null && !line.isEmpty()) {
                if (line.toLowerCase(Locale.US).startsWith("range:")) {
                    rangeHeader = line.substring(6).trim();
                }
            }

            String[] parts = reqLine.split(" ");
            if (parts.length < 2) return;
            String rawPath = parts[1].split("\\?")[0];
            rawPath = URLDecoder.decode(rawPath, "UTF-8");
            if (rawPath.equals("/") || rawPath.isEmpty()) rawPath = "/index.html";
            if (rawPath.contains("..")) return;

            String assetPath = "www" + rawPath;
            AssetManager am = getAssets();
            OutputStream out = socket.getOutputStream();

            long totalLen = -1;
            try {
                AssetFileDescriptor afd = am.openFd(assetPath);
                totalLen = afd.getLength();
                afd.close();
            } catch (Exception ignored) {}

            try (InputStream is = new BufferedInputStream(am.open(assetPath))) {
                String mime = mimeType(assetPath);
                if (rangeHeader != null && rangeHeader.startsWith("bytes=") && totalLen > 0) {
                    String[] r = rangeHeader.substring(6).split("-", 2);
                    long start = r[0].isEmpty() ? 0 : Long.parseLong(r[0]);
                    long end = (r.length > 1 && !r[1].isEmpty()) ? Long.parseLong(r[1]) : (totalLen - 1);
                    if (end >= totalLen) end = totalLen - 1;
                    long len = end - start + 1;

                    String hdr = "HTTP/1.1 206 Partial Content\r\n" +
                        "Content-Type: " + mime + "\r\n" +
                        "Accept-Ranges: bytes\r\n" +
                        "Content-Range: bytes " + start + "-" + end + "/" + totalLen + "\r\n" +
                        "Content-Length: " + len + "\r\n" +
                        "Connection: close\r\n\r\n";
                    out.write(hdr.getBytes("UTF-8"));
                    long skipped = 0;
                    while (skipped < start) {
                        long n = is.skip(start - skipped);
                        if (n <= 0) break;
                        skipped += n;
                    }
                    byte[] buf = new byte[16384];
                    long rem = len;
                    while (rem > 0) {
                        int read = is.read(buf, 0, (int) Math.min(buf.length, rem));
                        if (read == -1) break;
                        out.write(buf, 0, read);
                        rem -= read;
                    }
                } else {
                    String hdr = "HTTP/1.1 200 OK\r\n" +
                        "Content-Type: " + mime + "\r\n" +
                        "Accept-Ranges: bytes\r\n" +
                        (totalLen > 0 ? "Content-Length: " + totalLen + "\r\n" : "") +
                        "Connection: close\r\n\r\n";
                    out.write(hdr.getBytes("UTF-8"));
                    byte[] buf = new byte[16384];
                    int read;
                    while ((read = is.read(buf)) != -1) {
                        out.write(buf, 0, read);
                    }
                }
                out.flush();
            } catch (Exception e) {
                out.write("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes("UTF-8"));
                out.flush();
            }
        } catch (Exception ignored) {}
    }

    private String mimeType(String p) {
        String l = p.toLowerCase(Locale.US);
        if (l.endsWith(".html")) return "text/html; charset=utf-8";
        if (l.endsWith(".js") || l.endsWith(".mjs")) return "application/javascript; charset=utf-8";
        if (l.endsWith(".wasm")) return "application/wasm";
        if (l.endsWith(".json")) return "application/json; charset=utf-8";
        if (l.endsWith(".mp4")) return "video/mp4";
        if (l.endsWith(".jpg") || l.endsWith(".jpeg")) return "image/jpeg";
        if (l.endsWith(".png")) return "image/png";
        if (l.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }
}
