# SkillVox AI — Native Flutter Android App

Built natively with **Flutter + Dart + Material 3 + FlutterFire SDKs** (no WebView).

## 12 Implemented Screens
1. Splash (`lib/screens/splash/splash_screen.dart`)
2. Onboarding (`lib/screens/onboarding/onboarding_screen.dart`)
3. Login & Password Reset (`lib/screens/auth/login_screen.dart`)
4. Registration (`lib/screens/auth/register_screen.dart`)
5. Home Dashboard + Bottom Navigation (`lib/screens/home/`)
6. AI Speaking Practice (`lib/screens/speaking_practice/speaking_practice_screen.dart`)
7. Mock Interview (`lib/screens/mock_interview/mock_interview_screen.dart`)
8. Pronunciation Practice (`lib/screens/pronunciation/pronunciation_screen.dart`)
9. Grammar Exercises (`lib/screens/grammar/grammar_screen.dart`)
10. Performance Report with `fl_chart` (`lib/screens/performance_report/performance_report_screen.dart`)
11. User Profile (`lib/screens/profile/profile_screen.dart`)
12. Settings (`lib/screens/settings/settings_screen.dart`)

## Setup & Android APK Build Instructions

> Note: `google-services.json` is already placed at `android/android/app/google-services.json` with package name `Skilvox.ai` (project `skillvox-ai`).

1. **Install Flutter & Android Studio**:
   ```powershell
   winget install --id Google.Flutter -e
   winget install --id Google.AndroidStudio -e
   flutter doctor
   ```
2. **Generate Gradle / Android Runner Files** (inside `android/`):
   ```powershell
   cd "c:\Users\rohit\Downloads\Ai communication\android"
   flutter create . --platforms=android --org Skilvox --project-name comm_skill_android
   flutter pub get
   ```
3. **Ensure Permissions & Google Services Plugin in Generated Android Runner**:
   - In `android/android/app/src/main/AndroidManifest.xml`, add:
     ```xml
     <uses-permission android:name="android.permission.INTERNET" />
     <uses-permission android:name="android.permission.RECORD_AUDIO" />
     ```
   - Ensure `applicationId` in `android/android/app/build.gradle` (or `build.gradle.kts`) matches `Skilvox.ai` (from `google-services.json`), and `minSdk` is at least `23` (required by `firebase_auth` & `record`).
   - Run `flutterfire configure` (or enable Google Services Gradle plugin) so Firebase initializes cleanly.
4. **Run on Emulator / Device**:
   ```powershell
   flutter run
   ```
5. **Build Release APK**:
   ```powershell
   flutter build apk --release
   ```
   The APK will be generated at: `android/build/app/outputs/flutter-apk/app-release.apk`.
