import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { auth } from "../config/firebase";
import {
  createInitialUserRecords,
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

  async function login(email: string, password: string) {
    await signInWithEmailAndPassword(auth, email, password);
  }

  async function register(input: RegisterInput) {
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
  }

  async function logout() {
    await signOut(auth);
  }

  async function resetPassword(email: string) {
    await sendPasswordResetEmail(auth, email);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        progress,
        loading,
        login,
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
