package com.sstlnan.big5g;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;

public final class ConfigProvider extends ContentProvider {
    static final String PREFS = "big5g";
    static final String KEY_LARGE = "large_5g";
    static final String KEY_SIGNAL_RIGHT = "signal_right";
    static final String KEY_SCALE = "scale";

    @Override public boolean onCreate() { return true; }
    @Override public Cursor query(Uri uri, String[] projection, String selection, String[] args, String order) { return null; }
    @Override public String getType(Uri uri) { return "vnd.android.cursor.item/vnd.big5g.config"; }
    @Override public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String selection, String[] args) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues values, String selection, String[] args) { throw new UnsupportedOperationException(); }

    @Override
    public Bundle call(String method, String arg, Bundle extras) {
        if (!"getConfig".equals(method) || getContext() == null) return Bundle.EMPTY;
        var prefs = getContext().getSharedPreferences(PREFS, 0);
        Bundle out = new Bundle();
        out.putBoolean(KEY_LARGE, prefs.getBoolean(KEY_LARGE, true));
        out.putBoolean(KEY_SIGNAL_RIGHT, prefs.getBoolean(KEY_SIGNAL_RIGHT, true));
        out.putFloat(KEY_SCALE, prefs.getFloat(KEY_SCALE, 1.25f));
        return out;
    }
}
