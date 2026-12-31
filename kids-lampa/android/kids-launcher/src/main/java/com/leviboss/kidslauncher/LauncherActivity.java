package com.leviboss.kidslauncher;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;

public class LauncherActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_launcher);
        Button kids = findViewById(R.id.btn_kids);
        Button adult = findViewById(R.id.btn_adult);
        kids.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Kiosk.setUnlocked(LauncherActivity.this, false);
                Kiosk.launchKids(LauncherActivity.this);
            }
        });
        adult.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                startActivity(new Intent(LauncherActivity.this, PinActivity.class));
            }
        });
        Kiosk.applyPushedPin(this);
        Kiosk.tryDeviceOwnerLock(this);
        if (!Kiosk.unlocked(this)) {
            Kiosk.launchKids(this);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        Kiosk.tryDeviceOwnerLock(this);
        if (!Kiosk.unlocked(this)) {
            Kiosk.launchKids(this);
        }
    }

    @Override
    public void onBackPressed() {
        if (!Kiosk.unlocked(this)) {
            Kiosk.launchKids(this);
        } else {
            super.onBackPressed();
        }
    }
}
