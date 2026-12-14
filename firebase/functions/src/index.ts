import * as admin from "firebase-admin";

if (!admin.apps.length) {
  admin.initializeApp();
}

// Cloud Functions triggers and callable endpoints will be added module-by-module.
export {};
