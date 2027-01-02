package com.leviboss.kidslauncher;

import android.accessibilityservice.AccessibilityService;
import android.view.accessibility.AccessibilityEvent;

/**
 * Fire OS 8 cannot replace the default launcher. This service watches the
 * foreground package and brings the kids app back, same idea as LauncherHijack.
 * UNVERIFIED on a real Fire 7.
 */
public class GuardService extends AccessibilityService {
    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null) return;
        if (Kiosk.unlocked(this)) return;
        CharSequence pkg = event.getPackageName();
        if (pkg == null) return;
        String name = pkg.toString();
        if (Kiosk.isAllowedPackage(name)) return;
        // Fire launcher, Silk, Settings, recents, etc.
        Kiosk.launchKids(this);
    }

    @Override
    public void onInterrupt() {
    }
}
