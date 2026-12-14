# System Architecture

## Overview

Both clients are completely independent applications that authenticate against the same **Firebase Authentication** project, read/write real-time user data in **Cloud Firestore** and **Firebase Storage**, and call the **AI Analysis Backend** (`backend/`) for speech-to-text, grammar, pronunciation, and mock interview evaluation.

```text
+--------------------------+        +-----------------------------+
|   Web App (React + TS)   |        | Android App (Flutter/Dart)  |
|   web/                   |        | android/ (Native, No WebView)|
+------------+-------------+        +--------------+--------------+
             |                                     |
             +------------------+------------------+
                                |
          +---------------------+---------------------+
          |                                           |
          v                                           v
+--------------------+                      +-------------------+
|  Firebase Shared   |                      | AI Backend API    |
|  (firebase/)       | <---- Admin SDK ---- | (backend/FastAPI) |
| - Auth             |                      | - Speech-to-Text  |
| - Cloud Firestore  |                      | - Grammar NLP     |
| - Storage          |                      | - Pronunciation   |
| - Cloud Functions  |                      | - Mock Interview  |
+--------------------+                      +-------------------+
```

## Security Boundaries
- Frontend apps (`web/` and `android/`) ONLY hold public Firebase client configuration and communicate with the AI backend using the authenticated user's Firebase ID token.
- AI API keys and Firebase Admin credentials live exclusively in `backend/.env` and `firebase/functions/.env`.
- Firestore and Storage security rules enforce strict per-user access (`request.auth.uid == userId`).
