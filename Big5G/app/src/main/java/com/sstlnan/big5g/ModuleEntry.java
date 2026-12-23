package com.sstlnan.big5g;

import java.lang.reflect.Method;

import io.github.libxposed.api.XposedInterface;
import io.github.libxposed.api.XposedModule;

public final class ModuleEntry extends XposedModule {
    @Override
    public void onPackageReady(PackageReadyParam param) {
        if (!"com.android.systemui".equals(param.getPackageName())) return;
        try {
            ClassLoader loader = param.getClassLoader();
            Class<?> textView = loader.loadClass("android.widget.TextView");
            Method setText = textView.getDeclaredMethod("setText", CharSequence.class);
            hook(setText).intercept(new XposedInterface.Hooker() {
                @Override
                public Object intercept(XposedInterface.Chain chain) throws Throwable {
                    Object result = chain.proceed();
                    Object view = chain.getThisObject();
                    Object[] args = chain.getArgs().toArray();
                    if (view instanceof android.widget.TextView && args.length > 0 && args[0] instanceof CharSequence) {
                        StatusBarText.apply((android.widget.TextView) view, (CharSequence) args[0]);
                    }
                    return result;
                }
            });
            log(android.util.Log.INFO, "Big5G", "SystemUI hook installed");
        } catch (Throwable error) {
            log(android.util.Log.ERROR, "Big5G", "SystemUI hook install failed: " + error);
        }
    }
}
