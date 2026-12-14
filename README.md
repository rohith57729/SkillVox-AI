# AI-Based Real-Time Communication Skill Improvement System

A full-stack, AI-powered communication skill improvement platform for students and job seekers (**SkillVox AI**), built with two independent client applications connected to a shared Firebase (`skillvox-ai`) and Python FastAPI AI backend:

- **`web/`** — Independent React + TypeScript + Vite + Tailwind CSS + Firebase Web SDK application (9 full modules).
- **`android/`** — Independent Native Flutter + Dart + Material 3 + FlutterFire Android application (12 native screens, **no WebView**).
- **`backend/`** — Python FastAPI AI & Speech Processing Backend (`firebase-admin`, Gemini/OpenAI/Whisper, Azure Pronunciation Assessment, deterministic speaking metrics).
- **`firebase/`** — Shared Firestore rules, Storage rules, composite indexes, emulator config, and Cloud Functions starter.
- **`docs/`** — System architecture & Firestore data model documentation.

---

## Quick Start

### 1. Start the AI & Firebase Admin Backend (`backend/`)
1. Copy `backend/.env.example` to `backend/.env` (already created for `skillvox-ai`) and add your `GEMINI_API_KEY` or `OPENAI_API_KEY` (plus optional `AZURE_SPEECH_KEY` + `AZURE_SPEECH_REGION`).
2. Run the FastAPI server:
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
   ```
3. Run backend tests:
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m pytest -v
   ```

### 2. Deploy Shared Firebase Rules & Indexes (`firebase/`)
```powershell
npm install -g firebase-tools
firebase login
cd firebase
firebase deploy --only firestore:rules,firestore:indexes,storage
```

### 3. Run the React Web Application (`web/`)
```powershell
cd web
npm.cmd install
npm.cmd run dev
```
Open `http://localhost:5173`.

### 4. Build & Run the Native Flutter Android App (`android/`)
See [android/README.md](android/README.md) for Flutter SDK installation, `flutter create . --platforms=android`, microphone permission setup, and `flutter build apk --release`.
