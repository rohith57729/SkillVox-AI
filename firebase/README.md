# Shared Firebase Setup

Both `web/` (React) and `android/` (Flutter) connect to the **same** Firebase project.

## 1. Create the Firebase Project
1. Open the [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Enable **Authentication** -> Sign-in method -> **Email/Password**.
3. Create a **Cloud Firestore** database.
4. Enable **Firebase Storage**.
5. Copy `.firebaserc.example` to `.firebaserc` and replace `your-firebase-project-id` with your project ID.

## 2. Generate Service Account for `backend/`
1. In Firebase Console -> **Project Settings** -> **Service accounts** -> **Generate new private key**.
2. Save the JSON file as `backend/serviceAccountKey.json` (git-ignored).
3. Copy `backend/.env.example` to `backend/.env` and set `FIREBASE_PROJECT_ID` and `GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json`.

## 3. Deploy Rules & Indexes (after installing Node.js and Firebase CLI)
```powershell
firebase login
firebase deploy --only firestore:rules,firestore:indexes,storage
```

## 4. Run Local Emulators (optional)
```powershell
firebase emulators:start
```
