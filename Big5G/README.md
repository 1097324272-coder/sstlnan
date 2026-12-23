# Big5G

独立的 LSPosed / libxposed API 102 模块工程，目标是仅对 SystemUI 的蜂窝网络标签做轻量运行时调整，不替换 SystemUI APK。

## 当前实现范围

- 独立 Android application：applicationId `com.sstlnan.big5g`。
- LSPosed 静态作用域仅包含 `com.android.systemui`。
- 设置页：放大 5G 标签、将信号图标移动到标签右侧、字号倍率、恢复默认。
- 配置通过模块自己的 ContentProvider 暴露给 SystemUI 读取。
- 对未知厂商视图、Provider 不可用和反射异常采取失败关闭策略。

## 重要限制

目前属于第一版工程骨架。SystemUI 中的网络标签可能不是直接通过 `TextView.setText(CharSequence)` 更新；部分 ROM 使用自定义 Drawable、Flow/Binding 或其他重载。因此本版本的 Hook 入口和兄弟视图识别逻辑尚未在目标机验证，不能视为已适配 Xiaomi 18 Pro / HyperOS 4.0.100。双卡分别识别、网络类型的完整匹配和动态恢复仍需在实机日志基础上完成。

## 构建

GitHub Actions 工作流 `.github/workflows/big5g.yml` 在 push 或手动触发时构建 `Big5G/app`，输出 Debug APK Artifact。首次构建成功后才能确认依赖解析和编译是否通过。
