package com.leviboss.kidslauncher;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.Toast;

public class PinActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_pin);
        final EditText input = findViewById(R.id.pin_input);
        Button ok = findViewById(R.id.pin_ok);
        ok.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                String entered = input.getText() != null ? input.getText().toString() : "";
                if (Kiosk.pin(PinActivity.this).equals(entered)) {
                    Kiosk.setUnlocked(PinActivity.this, true);
                    try {
                        stopLockTask();
                    } catch (Exception ignored) {
                    }
                    finish();
                } else {
                    Toast.makeText(PinActivity.this, "Невірний PIN", Toast.LENGTH_SHORT).show();
                    input.setText("");
                }
            }
        });
    }
}
