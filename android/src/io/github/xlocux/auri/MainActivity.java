package io.github.xlocux.auri;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.TextView;

public class MainActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        TextView t = new TextView(this);
        t.setTextSize(28);
        t.setPadding(80, 80, 80, 80);
        boolean ok = Settings.canDrawOverlays(this);
        t.setText(ok ? "Auri is on screen.\nPress Back to close this page."
                : "Allow display over other apps:\nadb shell appops set " + getPackageName() + " SYSTEM_ALERT_WINDOW allow");
        setContentView(t);
        if (ok) startService(new Intent(this, OverlayService.class));
    }
}
