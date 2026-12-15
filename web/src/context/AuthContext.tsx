import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  GoogleAuthProvider,
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { auth } from "../config/firebase";
import {
  createInitialUserRecords,
  ensureUserRecordsIfMissing,
  subscribeToUserProfile,
  subscribeToUserProgress,
} from "../services/firestoreService";
import type { SkillLevel, UserProfile, UserProgress } from "../types/models";

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  education: string;
  careerGoal: string;
  skillLevel: SkillLevel;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  progress: UserProgress | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubProfile: (() => void) | undefined;
    let unsubProgress: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubProfile?.();
      unsubProgress?.();

      setUser(currentUser);

      if (!currentUser) {
        setProfile(null);
        setProgress(null);
        setLoading(false);
        return;
      }

      setLoading(false);

      unsubProfile = subscribeToUserProfile(
        currentUser.uid,
        (data) => {
          setProfile(data);
        },
        () => {
          // Ignore transient profile subscription errors so persisted auth still works.
        }
      );

      unsubProgress = subscribeToUserProgress(currentUser.uid, (data) => {
        setProgress(data);
      });
    });

    return () => {
      unsubAuth();
      unsubProfile?.();
      unsubProgress?.();
    };
  }, []);

  function formatAuthError(err: unknown): Error {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    switch (code) {
      case "auth/user-not-found":
        return new Error("Account not found with this email. Please check your email or sign up.");
      case "auth/wrong-password":
        return new Error("Password is incorrect. Please check your password or reset it.");
      case "auth/invalid-credential":
      case "auth/invalid-login-credentials":
        return new Error(
          "Account not found or password is incorrect. Double-check your email and password, or sign up."
        );
      case "auth/invalid-email":
        return new Error("Please enter a valid email address.");
      case "auth/email-already-in-use":
        return new Error("An account already exists with this email. Please sign in instead.");
      case "auth/weak-password":
        return new Error("Password is too weak. Please use at least 6 characters.");
      case "auth/too-many-requests":
        return new Error("Too many failed attempts. Please wait a moment or reset your password.");
      case "auth/network-request-failed":
        return new Error("Network error. Please check your internet connection and try again.");
      case "auth/popup-closed-by-user":
      case "auth/cancelled-popup-request":
        return new Error("Google sign-in popup was closed.");
      case "auth/unauthorized-domain":
        return new Error(
          "This URL domain is not authorized for Firebase sign-in. Open http://localhost:5173 or add this domain in Firebase Console -> Authentication -> Settings -> Authorized domains."
        );
      case "auth/operation-not-allowed":
        return new Error("This sign-in provider is not enabled yet in Firebase Console.");
      default:
        return err instanceof Error ? err : new Error("Authentication failed. Please try again.");
    }
  }

  async function login(email: string, password: string) {
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      void ensureUserRecordsIfMissing(cred.user.uid, {
        name: cred.user.displayName || email.split("@")[0] || "Learner",
        email: cred.user.email || email,
        photoUrl: cred.user.photoURL,
      });
    } catch (err) {
      throw formatAuthError(err);
    }
  }

  async function loginWithGoogle() {
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope("email");
      provider.addScope("profile");
      provider.setCustomParameters({ prompt: "select_account" });
      try {
        const cred = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
        await ensureUserRecordsIfMissing(cred.user.uid, {
          name: cred.user.displayName || cred.user.email?.split("@")[0] || "Learner",
          email: cred.user.email || "",
          photoUrl: cred.user.photoURL,
        });
      } catch (popupErr) {
        const code =
          typeof popupErr === "object" && popupErr !== null && "code" in popupErr
            ? String((popupErr as { code?: unknown }).code)
            : "";
        if (code === "auth/popup-blocked") {
          await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
          return;
        }
        throw popupErr;
      }
    } catch (err) {
      throw formatAuthError(err);
    }
  }

  async function register(input: RegisterInput) {
    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        input.email,
        input.password
      );
      await updateProfile(credential.user, { displayName: input.name });
      await createInitialUserRecords(credential.user.uid, {
        name: input.name,
        email: input.email,
        education: input.education,
        careerGoal: input.careerGoal,
        skillLevel: input.skillLevel,
      });
    } catch (err) {
      throw formatAuthError(err);
    }
  }

  async function logout() {
    await signOut(auth);
  }

  async function resetPassword(email: string) {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (err) {
      throw formatAuthError(err);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        progress,
        loading,
        login,
        loginWithGoogle,
        register,
        logout,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }
  return ctx;
}
