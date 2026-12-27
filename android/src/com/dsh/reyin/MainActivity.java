package com.dsh.reyin;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * Reyin —— 离线照片印框。
 *
 * 一个极简的 WebView 外壳：
 *  - 页面、渲染引擎、EXIF 库全部打包在 assets/index.html（无网络请求）
 *  - 选图：系统文件选择器（SAF），无需存储权限
 *  - 保存：分块通过 JS 桥写入 Pictures/Reyin；Android 10+ 走 MediaStore，
 *          Android 8/9 需要首次授权后直接写公共图片目录
 */
public class MainActivity extends Activity {

    private static final String TAG = "Reyin";
    private static final int REQ_FILES = 1001;
    private static final int REQ_STORAGE = 1002;
    private static final String ALBUM_DIR = "Reyin";

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;

    private OutputStream saveStream;
    private Uri saveUri;
    private File saveFile;
    private String saveName;
    private String saveMime;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.parseColor("#F4F1EA"));
        getWindow().setNavigationBarColor(Color.parseColor("#FFFDF9"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#F4F1EA"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setBlockNetworkLoads(true); // 保证完全离线
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setDefaultTextEncodingName("utf-8");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                // 页面是本地单文件，不允许跳转到外部地址
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("image/*");
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivityForResult(intent, REQ_FILES);
                    return true;
                } catch (Exception e) {
                    Log.e(TAG, "open picker failed", e);
                    filePathCallback = null;
                    callback.onReceiveValue(null);
                    return false;
                }
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i("ReyinWeb", m.messageLevel() + ": " + m.message()
                        + " @" + m.sourceId() + ":" + m.lineNumber());
                return true;
            }
        });

        webView.addJavascriptInterface(new Bridge(), "ReyinAndroid");

        ViewGroup.LayoutParams lp = new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        setContentView(webView, lp);

        webView.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != REQ_FILES) {
            super.onActivityResult(requestCode, resultCode, data);
            return;
        }
        if (filePathCallback == null) return;
        Uri[] results = null;
        if (resultCode == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                results = new Uri[clip.getItemCount()];
                for (int i = 0; i < clip.getItemCount(); i++) {
                    results[i] = clip.getItemAt(i).getUri();
                }
            } else if (data.getData() != null) {
                results = new Uri[]{data.getData()};
            }
            if (results != null) {
                ContentResolver cr = getContentResolver();
                for (Uri uri : results) {
                    if (uri == null) continue;
                    try {
                        cr.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    } catch (Exception e) {
                        // 有些文件提供方不支持持久授权；当前会话内仍可读取
                        Log.w(TAG, "takePersistableUriPermission failed: " + uri);
                    }
                }
            }
        }
        filePathCallback.onReceiveValue(results);
        filePathCallback = null;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == REQ_STORAGE) {
            boolean granted = grantResults.length > 0
                    && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            notifyStoragePermission(granted);
            return;
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }

    private void notifyStoragePermission(final boolean granted) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (webView == null) return;
                String script = "window.__reyinStoragePermission && window.__reyinStoragePermission("
                        + (granted ? "true" : "false") + ")";
                webView.evaluateJavascript(script, null);
            }
        });
    }

    @Override
    protected void onDestroy() {
        cancelSaveInternal();
        if (webView != null) {
            try {
                webView.removeJavascriptInterface("ReyinAndroid");
            } catch (Exception ignored) {
            }
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private void cancelSaveInternal() {
        if (saveStream != null) {
            try {
                saveStream.close();
            } catch (Exception ignored) {
            }
            saveStream = null;
        }
        if (saveUri != null) {
            try {
                getContentResolver().delete(saveUri, null, null);
            } catch (Exception ignored) {
            }
            saveUri = null;
        }
        if (saveFile != null) {
            try {
                //noinspection ResultOfMethodCallIgnored
                saveFile.delete();
            } catch (Exception ignored) {
            }
            saveFile = null;
        }
        saveName = null;
        saveMime = null;
    }

    private static String sanitizeFileName(String name) {
        String n = name == null ? "" : name;
        n = n.replace('/', '_').replace('\\', '_').replace('\0', '_').trim();
        if (n.length() == 0 || ".".equals(n) || "..".equals(n)) n = "photo.jpg";
        return n;
    }

    private static String appendSuffix(String name, int suffix) {
        int dot = name.lastIndexOf('.');
        if (dot > 0) {
            return name.substring(0, dot) + " (" + suffix + ")" + name.substring(dot);
        }
        return name + " (" + suffix + ")";
    }

    /** JS 桥：所有方法在 JavaBridge 线程执行。 */
    private class Bridge {

        @JavascriptInterface
        public String platform() {
            return "android";
        }

        @JavascriptInterface
        public String version() {
            return "2";
        }

        @JavascriptInterface
        public boolean needsStoragePermission() {
            return Build.VERSION.SDK_INT < Build.VERSION_CODES.Q
                    && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                    != PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void requestStoragePermission() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                            || checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                            == PackageManager.PERMISSION_GRANTED) {
                        notifyStoragePermission(true);
                        return;
                    }
                    requestPermissions(
                            new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE},
                            REQ_STORAGE);
                }
            });
        }

        @JavascriptInterface
        public boolean beginSave(String name, String mime) {
            cancelSaveInternal();
            try {
                String safeName = sanitizeFileName(name);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver cr = getContentResolver();
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Images.Media.DISPLAY_NAME, safeName);
                    v.put(MediaStore.Images.Media.MIME_TYPE, mime);
                    v.put(MediaStore.Images.Media.RELATIVE_PATH,
                            Environment.DIRECTORY_PICTURES + "/" + ALBUM_DIR);
                    v.put(MediaStore.Images.Media.IS_PENDING, 1);
                    Uri uri = cr.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) {
                        Log.e(TAG, "MediaStore insert returned null");
                        return false;
                    }
                    saveUri = uri;
                    saveName = safeName;
                    saveMime = mime;
                    OutputStream os = cr.openOutputStream(uri, "w");
                    if (os == null) {
                        Log.e(TAG, "openOutputStream returned null");
                        cancelSaveInternal();
                        return false;
                    }
                    saveStream = os;
                    return true;
                }

                if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                        != PackageManager.PERMISSION_GRANTED) {
                    Log.e(TAG, "storage permission not granted");
                    return false;
                }
                File dir = new File(
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),
                        ALBUM_DIR);
                if (!dir.exists() && !dir.mkdirs()) {
                    Log.e(TAG, "cannot create album directory");
                    return false;
                }
                File file = new File(dir, safeName);
                int suffix = 2;
                while (file.exists()) {
                    file = new File(dir, appendSuffix(safeName, suffix));
                    suffix++;
                }
                if (!file.createNewFile()) {
                    Log.e(TAG, "cannot create output file");
                    return false;
                }
                saveFile = file;
                OutputStream os = new FileOutputStream(file);
                saveStream = os;
                saveName = file.getName();
                saveMime = mime;
                return true;
            } catch (Exception e) {
                Log.e(TAG, "beginSave failed", e);
                cancelSaveInternal();
                return false;
            }
        }

        @JavascriptInterface
        public int writeChunk(String base64) {
            try {
                if (saveStream == null || base64 == null) return -1;
                byte[] data = Base64.decode(base64, Base64.DEFAULT);
                saveStream.write(data);
                return data.length;
            } catch (Exception e) {
                Log.e(TAG, "writeChunk failed", e);
                return -1;
            }
        }

        @JavascriptInterface
        public String endSave() {
            try {
                if (saveStream == null) return null;
                saveStream.flush();
                saveStream.close();
                saveStream = null;
                if (saveUri != null) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Images.Media.IS_PENDING, 0);
                    getContentResolver().update(saveUri, v, null, null);
                    String path = "Pictures/" + ALBUM_DIR + "/" + saveName;
                    saveUri = null;
                    saveName = null;
                    saveMime = null;
                    return path;
                }
                if (saveFile != null) {
                    final File file = saveFile;
                    final String mime = saveMime;
                    try {
                        MediaScannerConnection.scanFile(
                                MainActivity.this,
                                new String[]{file.getAbsolutePath()},
                                mime == null ? null : new String[]{mime},
                                null);
                    } catch (Exception scanError) {
                        Log.w(TAG, "media scan failed", scanError);
                    }
                    String path = "Pictures/" + ALBUM_DIR + "/" + file.getName();
                    saveFile = null;
                    saveName = null;
                    saveMime = null;
                    return path;
                }
                return null;
            } catch (Exception e) {
                Log.e(TAG, "endSave failed", e);
                cancelSaveInternal();
                return null;
            }
        }

        @JavascriptInterface
        public void cancelSave() {
            cancelSaveInternal();
        }

        @JavascriptInterface
        public void toast(String message) {
            final String msg = message == null ? "" : message;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show();
                    } catch (Exception ignored) {
                    }
                }
            });
        }
    }
}
