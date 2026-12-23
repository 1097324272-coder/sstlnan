package com.sstlnan.big5g;

import android.app.Activity;
import android.os.Bundle;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.LinearLayout;
import android.widget.SeekBar;
import android.widget.TextView;

public final class SettingsActivity extends Activity {
    private android.content.SharedPreferences prefs;
    private CheckBox large;
    private CheckBox signalRight;
    private TextView scaleLabel;
    private SeekBar scale;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences(ConfigProvider.PREFS, MODE_PRIVATE);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        int pad = (int) (20 * getResources().getDisplayMetrics().density);
        root.setPadding(pad, pad, pad, pad);

        TextView title = new TextView(this);
        title.setText("Big5G 状态栏设置");
        title.setTextSize(22);
        root.addView(title);

        large = new CheckBox(this);
        large.setText("放大 5G / 5G+ 标识");
        large.setChecked(prefs.getBoolean(ConfigProvider.KEY_LARGE, true));
        root.addView(large);

        signalRight = new CheckBox(this);
        signalRight.setText("将信号格移动到 5G 标识右侧");
        signalRight.setChecked(prefs.getBoolean(ConfigProvider.KEY_SIGNAL_RIGHT, true));
        root.addView(signalRight);

        scaleLabel = new TextView(this);
        root.addView(scaleLabel);
        scale = new SeekBar(this);
        scale.setMax(75);
        scale.setProgress(Math.round((prefs.getFloat(ConfigProvider.KEY_SCALE, 1.25f) - 1.0f) * 100));
        root.addView(scale, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        updateScaleLabel();

        scale.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar bar, int progress, boolean fromUser) { updateScaleLabel(); }
            @Override public void onStartTrackingTouch(SeekBar bar) {}
            @Override public void onStopTrackingTouch(SeekBar bar) {}
        });

        Button save = new Button(this);
        save.setText("保存设置");
        save.setOnClickListener(v -> save());
        root.addView(save);

        Button reset = new Button(this);
        reset.setText("恢复系统默认");
        reset.setOnClickListener(v -> {
            large.setChecked(false);
            signalRight.setChecked(false);
            scale.setProgress(0);
            save();
        });
        root.addView(reset);

        TextView note = new TextView(this);
        note.setText("保存后请在 LSPosed 中确认 Big5G 已启用，并重启 SystemUI（或重启手机）使设置完整生效。");
        note.setTextSize(13);
        root.addView(note);

        setContentView(root);
    }

    private void updateScaleLabel() {
        float factor = 1.0f + scale.getProgress() / 100.0f;
        scaleLabel.setText(String.format(java.util.Locale.ROOT, "5G 字号倍率：%.2fx", factor));
    }

    private void save() {
        prefs.edit()
            .putBoolean(ConfigProvider.KEY_LARGE, large.isChecked())
            .putBoolean(ConfigProvider.KEY_SIGNAL_RIGHT, signalRight.isChecked())
            .putFloat(ConfigProvider.KEY_SCALE, 1.0f + scale.getProgress() / 100.0f)
            .apply();
    }
}
