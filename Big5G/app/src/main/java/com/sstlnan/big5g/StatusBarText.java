package com.sstlnan.big5g;

import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.TextView;

import java.util.Collections;
import java.util.Map;
import java.util.WeakHashMap;

final class StatusBarText {
    private static final Uri CONFIG = Uri.parse("content://com.sstlnan.big5g.config");
    private static final Map<TextView, Float> ORIGINAL_SIZES =
            Collections.synchronizedMap(new WeakHashMap<>());
    private static final Map<ImageView, Integer> ORIGINAL_SIGNAL_POSITIONS =
            Collections.synchronizedMap(new WeakHashMap<>());

    private StatusBarText() {}

    static void apply(TextView view, CharSequence value) {
        if (!isNetworkBadge(value) || !isTargetLabel(view)) return;
        try {
            Bundle config = view.getContext().getContentResolver()
                    .call(CONFIG, "getConfig", null, null);
            if (config == null) return;

            boolean large = config.getBoolean(ConfigProvider.KEY_LARGE, true);
            boolean signalRight = config.getBoolean(ConfigProvider.KEY_SIGNAL_RIGHT, true);
            float scale = config.getFloat(ConfigProvider.KEY_SCALE, 1.25f);

            if (!ORIGINAL_SIZES.containsKey(view)) ORIGINAL_SIZES.put(view, view.getTextSize());
            Float original = ORIGINAL_SIZES.get(view);
            if (original != null) {
                view.setTextSize(TypedValue.COMPLEX_UNIT_PX, large ? original * scale : original);
            }

            ImageView signal = findSignal(view);
            if (signal != null) {
                ViewGroup row = (ViewGroup) view.getParent();
                if (!ORIGINAL_SIGNAL_POSITIONS.containsKey(signal)) {
                    ORIGINAL_SIGNAL_POSITIONS.put(signal, row.indexOfChild(signal));
                }
                if (signalRight) moveSignalAfterLabel(view, signal);
                else restoreSignalPosition(signal);
            }
        } catch (Throwable ignored) {
            // A provider or vendor-view mismatch must never crash SystemUI.
        }
    }

    private static boolean isTargetLabel(TextView view) {
        View parent = view.getParent() instanceof View ? (View) view.getParent() : null;
        return parent != null &&
                "com.android.systemui.statusbar.views.MobileSignalAnimatorContainer"
                        .equals(parent.getClass().getName()) &&
                view.getClass().getName().endsWith("MobileSignalAnimatorTextView");
    }

    private static boolean isNetworkBadge(CharSequence value) {
        if (value == null) return false;
        String text = value.toString().trim().toUpperCase(java.util.Locale.ROOT);
        return text.matches("5G(A|\\+|\\+\\+|UWB| UC| UW)?") ||
               text.matches("NR") || text.matches("5GE");
    }

    private static ImageView findSignal(TextView label) {
        if (!(label.getParent() instanceof ViewGroup)) return null;
        ViewGroup row = (ViewGroup) label.getParent();
        for (int i = 0; i < row.getChildCount(); i++) {
            View child = row.getChildAt(i);
            if (child instanceof ImageView &&
                    child.getClass().getName().endsWith("MobileSignalAnimatorView")) {
                return (ImageView) child;
            }
        }
        return null;
    }

    private static void moveSignalAfterLabel(TextView label, ImageView signal) {
        ViewGroup row = (ViewGroup) label.getParent();
        if (signal.getParent() != row) return;
        int labelIndex = row.indexOfChild(label);
        int signalIndex = row.indexOfChild(signal);
        if (signalIndex == labelIndex + 1) return;

        ViewGroup.LayoutParams params = signal.getLayoutParams();
        row.removeView(signal);
        int newLabelIndex = row.indexOfChild(label);
        row.addView(signal, Math.min(newLabelIndex + 1, row.getChildCount()), params);
    }

    private static void restoreSignalPosition(ImageView signal) {
        if (!(signal.getParent() instanceof ViewGroup)) return;
        ViewGroup row = (ViewGroup) signal.getParent();
        Integer original = ORIGINAL_SIGNAL_POSITIONS.get(signal);
        if (original == null) return;
        int current = row.indexOfChild(signal);
        if (current == original) return;

        ViewGroup.LayoutParams params = signal.getLayoutParams();
        row.removeView(signal);
        row.addView(signal, Math.min(original, row.getChildCount()), params);
    }
}
