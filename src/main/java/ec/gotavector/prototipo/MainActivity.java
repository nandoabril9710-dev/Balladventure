package ec.gotavector.prototipo;

import android.app.Activity;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.Surface;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

public final class MainActivity extends Activity implements SensorEventListener {
    private WebView game;
    private SensorManager sensors;
    private Sensor gravity;
    private boolean active, tiltRequested, subscribed;
    private long sent;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(8,13,28));
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(8,13,28));
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setVerticalScrollBarEnabled(false);
        game.setHorizontalScrollBarEnabled(false);
        game.getSettings().setJavaScriptEnabled(true);
        game.getSettings().setDomStorageEnabled(true);
        game.getSettings().setAllowContentAccess(false);
        game.getSettings().setAllowFileAccess(false);
        game.getSettings().setBlockNetworkLoads(true);
        game.getSettings().setMediaPlaybackRequiresUserGesture(true);
        game.addJavascriptInterface(new LocalMarker(), "VectorAndroid");
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        root.addView(game, new FrameLayout.LayoutParams(-1,-1, Gravity.CENTER));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets cutout = insets.getInsets(WindowInsets.Type.displayCutout());
                view.setPadding(cutout.left, cutout.top, cutout.right,cutout.bottom);
                return insets;
            });
        }
        sensors = (SensorManager)getSystemService(SENSOR_SERVICE);
        if (sensors != null) {
            gravity = sensors.getDefaultSensor(Sensor.TYPE_GRAVITY);
            if (gravity == null) gravity = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        }
        game.loadUrl("file:///android_asset/index.html");
        hideBars();
    }
    public final class LocalMarker {
        @JavascriptInterface public boolean available() { return true; }
        @JavascriptInterface public void setTiltEnabled(boolean enabled) {
            runOnUiThread(() -> { tiltRequested = enabled; syncSensor(); });
        }
    }
    private void syncSensor() {
        if (sensors == null || gravity == null) return;
        boolean start = active && tiltRequested;
        if (start && !subscribed) {
            sent = 0;
            subscribed = sensors.registerListener(this, gravity, SensorManager.SENSOR_DELAY_GAME);
        } else if (!start && subscribed) {
            sensors.unregisterListener(this);
            subscribed = false;
        }
    }
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN |
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }
    @Override public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) hideBars(); }
    @Override protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
        active = true; syncSensor();
    }
    @Override protected void onPause() {
        active = false;
        syncSensor();
        if (game != null) {
            game.evaluateJavascript("window.vectorPause&&window.vectorPause()", null);
            game.onPause();
        }
        super.onPause();
    }
    @Override public void onBackPressed() {
        if (game != null) game.evaluateJavascript("window.vectorPause&&window.vectorPause()", null);
        else super.onBackPressed();
    }
    @Override protected void onDestroy() {
        if (game != null) {
            ((FrameLayout) game.getParent()).removeView(game);
            game.removeJavascriptInterface("VectorAndroid");
            game.destroy();
            game = null;
        }
        super.onDestroy();
    }
    @Override public void onSensorChanged(SensorEvent e) {
        if (!active || game == null || e.values.length < 3) return;
        // Java coordinates use the device's natural orientation; remap to the current display.
        // Accelerometer fallback is filtered/calibrated together with the gravity sensor in JS.
        float sx=e.values[0], sy=e.values[1], z=e.values[2];
        if (!Float.isFinite(sx) || !Float.isFinite(sy) || !Float.isFinite(z)) return;
        if (sent != 0 && e.timestamp-sent < 22_000_000L) return;
        int rot = getWindowManager().getDefaultDisplay().getRotation();
        float x=-sx, y=sy;
        if(rot==Surface.ROTATION_90){x=-sy;y=-sx;}
        else if(rot==Surface.ROTATION_180){x=sx;y=-sy;}
        else if(rot==Surface.ROTATION_270){x=sy;y=sx;}
        sent = e.timestamp;
        game.evaluateJavascript("window.vectorMotion&&window.vectorMotion("+Float.toString(x)+","+Float.toString(y)+","+Float.toString(z)+","+rot+")",null);
    }
    @Override public void onAccuracyChanged(Sensor sensor,int accuracy) {}
}
