package com.sstlnan.big5g;

import android.content.Context;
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

    private StatusBarText() {}

    static void apply(TextView view, CharSequence value) {
        if (!isNetworkBadge(value)) return;
        try {
            Bundle config = view.getContext().getContentResolver()
                    .call(CONFIG, "getConfig", null, null);
            if (config == null) return;

            boolean large = config.getBoolean(ConfigProvider.KEY_LARGE, true);
            boolean signalRight = config.getBoolean(ConfigProvider.KEY_SIGNAL_RIGHT, true);
            float scale = config.getFloat(ConfigProvider.KEY_SCALE, 1.25f);

            if (!ORIGINAL_SIZES.containsKey(view)) {
                ORIGINAL_SIZES.put(view, view.getTextSize());
            }
            Float original = ORIGINAL_SIZES.get(view);
            view.setTextSize(TypedValue.COMPLEX_UNIT_PX, large ? original * scale : original);

            if (signalRight) moveSignalAfterLabel(view);
        } catch (Throwable ignored) {
            // A provider or vendor-view mismatch must never crash SystemUI.
        }
    }

    private static boolean isNetworkBadge(CharSequence value) {
        if (value == null) return false;
        String text = value.toString().trim().toUpperCase(java.util.Locale.ROOT);
        return text.matches("5G(A|\\+|\\+\\+|UWB| UC| UW)?") ||
               text.matches("NR") || text.matches("5GE");
    }

    private static void moveSignalAfterLabel(TextView label) {
        if (!(label.getParent() instanceof ViewGroup)) return;
        ViewGroup row = (ViewGroup) label.getParent();
        int labelIndex = row.indexOfChild(label);
        if (labelIndex < 0) return;

        ImageView signal = null;
        for (int i = 0; i < row.getChildCount(); i++) {
            View child = row.getChildAt(i);
            if (child instanceof ImageView && child != label) {
                signal = (ImageView) child;
                break;
            }
        }
        if (signal == null) return;
        int signalIndex = row.indexOfChild(signal);
        if (signalIndex == labelIndex + 1) return;

        ViewGroup.LayoutParams params = signal.getLayoutParams();
        row.removeView(signal);
        int newLabelIndex = row.indexOfChild(label);
        row.addView(signal, Math.min(newLabelIndex + 1, row.getChildCount()), params);
    }
}
