package com.leviboss.kidslauncher;

import android.app.Activity;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

final class Kiosk {
    static final String PREFS = "kids_launcher";
    static final String KIDS_PKG = "com.leviboss.kidslampa";
    static final String PLAYER_JUST = "com.brouken.player";
    static final String PLAYER_MPV = "is.xyz.mpv";

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean unlocked(Context c) {
        return prefs(c).getBoolean("adult_unlocked", false);
    }

    static void setUnlocked(Context c, boolean v) {
        prefs(c).edit().putBoolean("adult_unlocked", v).apply();
    }

    static String pin(Context c) {
        return prefs(c).getString("pin", "0000");
    }

    /** Reads uk_kids_pin from the file the PC setup tool pushes. */
    static void applyPushedPin(Context c) {
        java.io.File f = new java.io.File("/data/local/tmp/kids-lampa-config.json");
        if (!f.isFile() || !f.canRead()) return;
        try {
            java.io.BufferedReader r = new java.io.BufferedReader(new java.io.FileReader(f));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = r.readLine()) != null) sb.append(line);
            r.close();
            org.json.JSONObject o = new org.json.JSONObject(sb.toString());
            String pin = o.optString("uk_kids_pin", "");
            if (pin.length() >= 4) prefs(c).edit().putString("pin", pin).apply();
        } catch (Exception ignored) {
        }
    }

    static boolean isAllowedPackage(String pkg) {
        if (pkg == null) return false;
        return pkg.equals(KIDS_PKG)
                || pkg.equals("com.leviboss.kidslauncher")
                || pkg.equals(PLAYER_JUST)
                || pkg.equals(PLAYER_MPV)
                || pkg.equals("com.android.systemui");
    }

    static void launchKids(Context c) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(KIDS_PKG);
        if (i == null) {
            i = new Intent(c, LauncherActivity.class);
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        c.startActivity(i);
    }

    static boolean tryDeviceOwnerLock(Activity activity) {
        try {
            DevicePolicyManager dpm = (DevicePolicyManager) activity.getSystemService(Context.DEVICE_POLICY_SERVICE);
            ComponentName admin = new ComponentName(activity, AdminReceiver.class);
            if (dpm == null || !dpm.isDeviceOwnerApp(activity.getPackageName())) {
                return false;
            }
            dpm.setLockTaskPackages(admin, new String[]{
                    activity.getPackageName(), KIDS_PKG, PLAYER_JUST, PLAYER_MPV
            });
            if (Build.VERSION.SDK_INT >= 28) {
                dpm.setLockTaskFeatures(admin, DevicePolicyManager.LOCK_TASK_FEATURE_NONE);
            }
            activity.startLockTask();
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
