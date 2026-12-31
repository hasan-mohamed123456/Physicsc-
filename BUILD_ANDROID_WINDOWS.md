# دليل تشغيل وبناء PHYSICS LAB 3 على Android (APK) و Windows (EXE)

يعتمد المشروع على بنية برمجية موحّدة (React + TypeScript + Three.js + Vite + IndexedDB)، مما يتيح تشغيله دون إنترنت على الويب (PWA)، وتغليفه كتطبيق أصلي لكل من **Android (APK)** و **Windows (EXE)**.

> ملاحظة: بيئة المعاينة السحابية لا تولّد ملفات APK أو EXE الموقّعة مباشرةً؛ تم تجهيز جميع ملفات الإعدادات (`capacitor.config.json` و `src-tauri/tauri.conf.json`) لتنفيذ البناء محلياً بالأوامر التالية.

---

## 1. التشغيل المحلي (تطوير)
```bash
npm install
npm run dev
```
ثم افتح المتصفح على `http://localhost:3000`.

---

## 2. البناء الإنتاجي المشترك
```bash
npm run build
```
تُنتَج الملفات الجاهزة للعمل دون إنترنت داخل مجلد `dist/`.

---

## 3. بناء تطبيق Android (صيغة APK) باستخدام Capacitor
المتطلبات: **Android Studio** + **Java JDK 17**.

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap add android
npx cap sync android
npx cap open android
```
من داخل Android Studio:
1. اختر `Build > Build Bundle(s) / APK(s) > Build APK(s)`.
2. ستجد ملف APK في: `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## 4. بناء تطبيق Windows (صيغة EXE) باستخدام Tauri أو تحويل APK إلى EXE مباشرة
المتطلبات: **Rust (`rustup`)** + **Visual Studio Build Tools (C++)** + **WebView2**.

لبناء نسخة Windows مباشرةً من الكود:
```bash
npm install -D @tauri-apps/cli
npx tauri build
```

أو لتحويل ملف `.apk` جاهز مباشرةً إلى `.exe` (استخراج حزمة التطبيق من داخل الـ APK وتغليفها كبرنامج Windows):
```bash
npm run apk-to-exe -- path/to/PHYSICS-LAB-android-debug.apk
```
ستجد ملفات `.exe` (`PHYSICS-LAB-windows-setup.exe` و `PHYSICS-LAB-windows-portable.exe`) في مجلد `release-artifacts/`.

---

## 5. البناء التلقائي عبر GitHub Actions (EXE + APK)
تمت إضافة ملف `.github/workflows/build-exe-apk.yml` وملفات **Tauri v2** الكاملة داخل `src-tauri/`.

1. ارفع المشروع إلى مستودع GitHub (عبر زر GitHub في المحادثة).
2. بعد كل رفع على فرع `main` أو `master` (أو تشغيل يدوي من تبويب **Actions > Build EXE & APK > Run workflow**)، يقوم GitHub تلقائياً ببناء وتحميل:
   - **Windows EXE** (ملف التثبيت `PHYSICS-LAB-3-windows-setup.exe` + نسخة محمولة `PHYSICS-LAB-3-windows-portable.exe`)
   - **Android APK** (`PHYSICS-LAB-3-android-debug.apk` جاهز للتثبيت المباشر على هواتف Android)
3. لتحويل البناء إلى **Release** رسمي برابط تحميل مباشر، أنشئ Tag يبدأ بحرف `v` (مثل `v1.0.0`):
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
4. *(اختياري)* لبناء APK موقّع بصيغة `release`، أضف هذه الأسرار في `Settings > Secrets and variables > Actions`:
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`

---

## 6. التثبيت المباشر كـ PWA (دون إنترنت)
التطبيق يتضمن Service Worker و Web App Manifest عبر `vite-plugin-pwa`. بعد البناء والنشر عبر HTTPS، اضغط زر «تثبيت التطبيق» في أعلى الشاشة لتثبيته على الهاتف أو الحاسوب والعمل دون إنترنت.
