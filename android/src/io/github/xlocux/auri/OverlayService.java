package io.github.xlocux.auri;

import android.app.Service;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.IBinder;
import android.view.Gravity;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;

/** A transparent, non-focusable web view floating over every app (Kodi keeps the remote control). */
public class OverlayService extends Service {
    private WebView web;
    private android.speech.tts.TextToSpeech tts;
    private boolean ttsReady;

    /** window.AuriTTS: lets the page's speechSynthesis talk through Android's own engine. */
    private class Bridge {
        @android.webkit.JavascriptInterface
        public void speak(final int id, String text, float rate, float pitch, float vol) {
            if (!ttsReady) { js("window.__tts&&window.__tts('error'," + id + ")"); return; }
            tts.setSpeechRate(Math.max(0.5f, Math.min(2f, rate)));
            tts.setPitch(Math.max(0.5f, Math.min(2f, pitch)));
            android.os.Bundle b = new android.os.Bundle();
            b.putFloat(android.speech.tts.TextToSpeech.Engine.KEY_PARAM_VOLUME, Math.max(0f, Math.min(1f, vol)));
            tts.speak(text, android.speech.tts.TextToSpeech.QUEUE_ADD, b, String.valueOf(id));
        }
        @android.webkit.JavascriptInterface
        public void stop() { if (tts != null) tts.stop(); }
    }

    private void js(final String code) {
        if (web != null) web.post(new Runnable() { public void run() { web.evaluateJavascript(code, null); } });
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        if (web == null) {
            web = new WebView(this);
            web.setBackgroundColor(Color.TRANSPARENT);
            WebSettings s = web.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setMediaPlaybackRequiresUserGesture(false);
            tts = new android.speech.tts.TextToSpeech(this, new android.speech.tts.TextToSpeech.OnInitListener() {
                public void onInit(int status) {
                    ttsReady = status == android.speech.tts.TextToSpeech.SUCCESS;
                    if (ttsReady) {
                        // the first language this engine really has: English (Auri's lines are English), else the device's own
                        java.util.Locale[] want = { java.util.Locale.US, java.util.Locale.UK, java.util.Locale.ENGLISH, java.util.Locale.getDefault() };
                        for (java.util.Locale l : want) {
                            if (tts.isLanguageAvailable(l) >= android.speech.tts.TextToSpeech.LANG_AVAILABLE) { tts.setLanguage(l); break; }
                        }
                        android.util.Log.d("auri", "tts language " + tts.getLanguage() + " voices " + (tts.getVoices() == null ? 0 : tts.getVoices().size()));
                    }
                }
            });
            tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
                public void onStart(String id) { js("window.__tts&&window.__tts('start'," + id + ")"); }
                public void onDone(String id) { js("window.__tts&&window.__tts('end'," + id + ")"); }
                public void onError(String id) { js("window.__tts&&window.__tts('error'," + id + ")"); }
            });
            web.addJavascriptInterface(new Bridge(), "AuriTTS");
            web.setWebChromeClient(new android.webkit.WebChromeClient() {
                @Override public boolean onConsoleMessage(android.webkit.ConsoleMessage m) {
                    android.util.Log.d("auri", m.message() + " @" + m.sourceId() + ":" + m.lineNumber());
                    return true;
                }
            });
            s.setAllowFileAccess(true);
            s.setAllowFileAccessFromFileURLs(true);
            s.setAllowUniversalAccessFromFileURLs(true);
            web.loadUrl("file:///android_asset/tv.html");
            WindowManager.LayoutParams p = new WindowManager.LayoutParams(560, 680,
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
                    PixelFormat.TRANSLUCENT);
            p.gravity = Gravity.BOTTOM | Gravity.END;
            p.x = 60;      // keep clear of the TV's overscan edge
            p.y = 60;
            ((WindowManager) getSystemService(WINDOW_SERVICE)).addView(web, p);
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        if (tts != null) tts.shutdown();
        if (web != null) ((WindowManager) getSystemService(WINDOW_SERVICE)).removeView(web);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent i) { return null; }
}
