package com.leviboss.kidslampa;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private WebView web;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemUi();

        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                injectPushedConfig(view);
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "KidsBridge");

        String remote = getIntent() != null ? getIntent().getStringExtra("url") : null;
        if (remote == null || remote.isEmpty()) {
            SharedPreferences p = getSharedPreferences("kids", MODE_PRIVATE);
            remote = p.getString("web_url", "");
        }
        if (remote != null && remote.startsWith("http")) {
            web.loadUrl(remote);
        } else {
            web.loadUrl("file:///android_asset/www/index.html");
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemUi();
        if (web != null) web.onResume();
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        // Swallow back so the child stays in the kids app. Adult exit is PIN in the page.
    }

    /** Setup tool pushes JSON to /data/local/tmp/kids-lampa-config.json (adb, no secrets in git). */
    private void injectPushedConfig(WebView view) {
        File f = new File("/data/local/tmp/kids-lampa-config.json");
        if (!f.isFile() || !f.canRead()) return;
        StringBuilder sb = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(f), StandardCharsets.UTF_8))) {
            String line;
            while ((line = r.readLine()) != null) sb.append(line).append('\n');
        } catch (Exception e) {
            return;
        }
        String json = sb.toString().trim();
        if (json.isEmpty() || json.charAt(0) != '{') return;
        String quoted = org.json.JSONObject.quote(json);
        view.evaluateJavascript(
                "(function(){try{var m=JSON.parse(" + quoted + ");" +
                        "if(window.KidsConfig){KidsConfig.applyMap(m);KidsConfig.persist();}" +
                        "}catch(e){}})();",
                null);
    }

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    public class Bridge {
        @JavascriptInterface
        public void play(String url, String title, int positionMs) {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(Uri.parse(url), "video/*");
                    i.putExtra("title", title);
                    i.putExtra("position", positionMs);
                    i.putExtra("return_result", true);
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    if (tryPackage(i, "com.brouken.player") || tryPackage(i, "is.xyz.mpv")) {
                        return;
                    }
                    startActivity(i);
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void unlock() {
            SharedPreferences p = getSharedPreferences("kids", MODE_PRIVATE);
            p.edit().putBoolean("adult_unlocked", true).apply();
            Intent i = new Intent("com.leviboss.kidslauncher.UNLOCK");
            i.setPackage("com.leviboss.kidslauncher");
            sendBroadcast(i);
        }

        @JavascriptInterface
        public void setWebUrl(String url) {
            getSharedPreferences("kids", MODE_PRIVATE).edit().putString("web_url", url).apply();
        }

        private boolean tryPackage(Intent base, String pkg) {
            try {
                Intent i = new Intent(base);
                i.setPackage(pkg);
                startActivity(i);
                return true;
            } catch (Exception e) {
                return false;
            }
        }
    }
}
