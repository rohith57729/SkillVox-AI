import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { db, storage } from "../config/firebase";
import type {
  InterviewSession,
  PracticeSession,
  UserProfile,
  UserProgress,
} from "../types/models";

export async function ensureUserRecordsIfMissing(
  uid: string,
  fallback: { name: string; email: string; photoUrl?: string | null }
): Promise<void> {
  try {
    const userRef = doc(db, "users", uid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(
        userRef,
        {
          uid,
          name: fallback.name || "Learner",
          email: fallback.email || "",
          education: "",
          careerGoal: "",
          skillLevel: "beginner",
          photoUrl: fallback.photoUrl ?? null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    const progRef = doc(db, "progress", uid);
    const progSnap = await getDoc(progRef);
    if (!progSnap.exists()) {
      await setDoc(
        progRef,
        {
          userId: uid,
          grammarScore: 0,
          fluencyScore: 0,
          vocabularyScore: 0,
          clarityScore: 0,
          overallScore: 0,
          completedSessions: 0,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch {
    // Non-fatal if offline; subscriptions hydrate when online.
  }
}

export async function createInitialUserRecords(
  uid: string,
  profile: Omit<UserProfile, "uid" | "createdAt" | "updatedAt">
): Promise<void> {
  await setDoc(doc(db, "users", uid), {
    uid,
    ...profile,
    photoUrl: profile.photoUrl ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(doc(db, "progress", uid), {
    userId: uid,
    grammarScore: 0,
    fluencyScore: 0,
    vocabularyScore: 0,
    clarityScore: 0,
    overallScore: 0,
    completedSessions: 0,
    updatedAt: serverTimestamp(),
  });
}

export async function updateUserProfileRecord(
  uid: string,
  updates: Partial<Omit<UserProfile, "uid" | "email" | "createdAt">>
): Promise<void> {
  await setDoc(
    doc(db, "users", uid),
    {
      ...updates,
      uid,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export function subscribeToUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, "users", uid),
    (snapshot) => {
      onData(snapshot.exists() ? (snapshot.data() as UserProfile) : null);
    },
    (err) => onError?.(err)
  );
}

export function subscribeToUserProgress(
  uid: string,
  onData: (progress: UserProgress) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, "progress", uid),
    (snapshot) => {
      if (snapshot.exists()) {
        onData(snapshot.data() as UserProgress);
      } else {
        onData({
          userId: uid,
          grammarScore: 0,
          fluencyScore: 0,
          vocabularyScore: 0,
          clarityScore: 0,
          overallScore: 0,
          completedSessions: 0,
        });
      }
    },
    (err) => onError?.(err)
  );
}

export function subscribeToPracticeSessions(
  uid: string,
  maxItems: number,
  onData: (sessions: PracticeSession[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, "practice_sessions"),
    where("userId", "==", uid),
    orderBy("createdAt", "desc"),
    limit(maxItems)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        sessionId: d.id,
        ...(d.data() as Omit<PracticeSession, "sessionId">),
      }));
      onData(items);
    },
    (err) => onError?.(err)
  );
}

export function subscribeToInterviewSessions(
  uid: string,
  maxItems: number,
  onData: (sessions: InterviewSession[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, "interview_sessions"),
    where("userId", "==", uid),
    orderBy("createdAt", "desc"),
    limit(maxItems)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        interviewId: d.id,
        ...(d.data() as Omit<InterviewSession, "interviewId">),
      }));
      onData(items);
    },
    (err) => onError?.(err)
  );
}

export async function uploadUserAudio(
  uid: string,
  blob: Blob,
  folder: "communication" | "pronunciation" | "interview" | "live_recording"
): Promise<string> {
  const path = `users/${uid}/audio/${folder}/${Date.now()}.webm`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, blob, { contentType: blob.type || "audio/webm" });
  return path;
}

export async function uploadLiveRecordingAudio(
  uid: string,
  blob: Blob
): Promise<{ storagePath: string; downloadUrl: string }> {
  const storagePath = `users/${uid}/audio/live_recording/${Date.now()}.webm`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, blob, { contentType: blob.type || "audio/webm" });
  const downloadUrl = await getDownloadURL(storageRef);
  return { storagePath, downloadUrl };
}

export async function deleteStorageFile(storagePath: string): Promise<void> {
  if (!storagePath) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Ignore missing or unconfigured Storage bucket errors.
  }
}

export async function uploadUserProfilePhoto(uid: string, file: File): Promise<string> {
  const ext = file.name.split(".").pop() || "jpg";
  const path = `users/${uid}/profile/avatar-${Date.now()}.${ext}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type || "image/jpeg" });
  return getDownloadURL(storageRef);
}
