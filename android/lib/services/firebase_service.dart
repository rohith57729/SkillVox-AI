import 'dart:async';
import 'dart:io';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_storage/firebase_storage.dart';

import '../models/app_models.dart';

class FirebaseService {
  final FirebaseAuth _auth = FirebaseAuth.instance;
  final FirebaseFirestore _db = FirebaseFirestore.instance;
  final FirebaseStorage _storage = FirebaseStorage.instance;

  Stream<User?> get authStateChanges => _auth.authStateChanges();
  User? get currentUser => _auth.currentUser;

  static String formatAuthError(Object err) {
    if (err is TimeoutException) {
      return 'Request timed out. Please check your internet connection and try again.';
    }
    if (err is FirebaseAuthException) {
      switch (err.code) {
        case 'user-not-found':
          return 'Account not found with this email. Please check your email or sign up.';
        case 'wrong-password':
          return 'Password is incorrect. Please check your password or tap Forgot password?.';
        case 'invalid-credential':
        case 'INVALID_LOGIN_CREDENTIALS':
          return 'Account not found or password is incorrect. Double-check your email and password, or tap Sign Up.';
        case 'invalid-email':
          return 'Please enter a valid email address.';
        case 'email-already-in-use':
          return 'An account already exists with this email. Please switch to Login.';
        case 'weak-password':
          return 'Password is too weak. Please use at least 6 characters.';
        case 'too-many-requests':
          return 'Too many failed attempts. Please wait a moment or reset your password.';
        case 'network-request-failed':
          return 'Network error. Please check your internet connection and try again.';
        case 'user-disabled':
          return 'This account has been disabled.';
        case 'invalid-phone-number':
          return 'Enter a valid phone number with country code (e.g. +919876543210).';
        case 'invalid-verification-code':
          return 'Invalid OTP code. Please check the 6-digit SMS code and try again.';
        case 'session-expired':
          return 'OTP code expired. Please request a new OTP.';
        case 'quota-exceeded':
          return 'Daily SMS OTP limit reached. Please try again later or sign in with Email or Google.';
        case 'web-context-canceled':
        case 'canceled':
          return 'Sign-in was canceled.';
        default:
          return err.message ?? 'Authentication failed. Please try again.';
      }
    }
    return err.toString().replaceFirst('Exception: ', '');
  }

  Future<UserCredential> signInWithGoogle() async {
    final provider = GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    final cred = await _auth
        .signInWithProvider(provider)
        .timeout(const Duration(seconds: 45));
    if (cred.user != null) {
      unawaited(ensureUserRecordsIfMissing(cred.user!));
    }
    return cred;
  }

  Future<UserCredential> signIn(String email, String password) async {
    final cred = await _auth
        .signInWithEmailAndPassword(email: email, password: password)
        .timeout(const Duration(seconds: 25));
    // Ensure Firestore profile/progress exist without blocking login if network is slow.
    if (cred.user != null) {
      unawaited(ensureUserRecordsIfMissing(cred.user!));
    }
    return cred;
  }

  Future<void> ensureUserRecordsIfMissing(User user) async {
    try {
      final userRef = _db.collection('users').doc(user.uid);
      final userSnap = await userRef.get().timeout(const Duration(seconds: 8));
      if (!userSnap.exists) {
        await userRef.set({
          'uid': user.uid,
          'name': (user.displayName ?? '').trim().isNotEmpty
              ? user.displayName!.trim()
              : ((user.email ?? '').isNotEmpty
                  ? user.email!.split('@').first
                  : (user.phoneNumber ?? 'Learner')),
          'email': user.email ?? (user.phoneNumber ?? ''),
          'education': '',
          'careerGoal': '',
          'skillLevel': 'beginner',
          'photoUrl': null,
          'createdAt': FieldValue.serverTimestamp(),
          'updatedAt': FieldValue.serverTimestamp(),
        }, SetOptions(merge: true));
      }

      final progRef = _db.collection('progress').doc(user.uid);
      final progSnap = await progRef.get().timeout(const Duration(seconds: 8));
      if (!progSnap.exists) {
        await progRef.set({
          'userId': user.uid,
          'grammarScore': 0,
          'fluencyScore': 0,
          'vocabularyScore': 0,
          'clarityScore': 0,
          'overallScore': 0,
          'completedSessions': 0,
          'updatedAt': FieldValue.serverTimestamp(),
        }, SetOptions(merge: true));
      }
    } catch (_) {
      // Non-fatal; Firestore streams will hydrate when online.
    }
  }

  Future<UserCredential> register({
    required String name,
    required String email,
    required String password,
    required String education,
    required String careerGoal,
    required String skillLevel,
  }) async {
    final cred = await _auth.createUserWithEmailAndPassword(
      email: email,
      password: password,
    );
    await cred.user?.updateDisplayName(name);

    final uid = cred.user!.uid;
    await _db.collection('users').doc(uid).set({
      'uid': uid,
      'name': name,
      'email': email,
      'education': education,
      'careerGoal': careerGoal,
      'skillLevel': skillLevel,
      'photoUrl': null,
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    });

    await _db.collection('progress').doc(uid).set({
      'userId': uid,
      'grammarScore': 0,
      'fluencyScore': 0,
      'vocabularyScore': 0,
      'clarityScore': 0,
      'overallScore': 0,
      'completedSessions': 0,
      'updatedAt': FieldValue.serverTimestamp(),
    });

    return cred;
  }

  Future<void> sendPasswordReset(String email) {
    return _auth
        .sendPasswordResetEmail(email: email)
        .timeout(const Duration(seconds: 20));
  }

  Future<void> signOut() {
    return _auth.signOut();
  }

  Future<String?> getIdToken() async {
    return _auth.currentUser?.getIdToken();
  }

  Stream<UserProfileModel?> streamUserProfile(String uid) {
    return _db.collection('users').doc(uid).snapshots().map((snap) {
      if (!snap.exists || snap.data() == null) return null;
      return UserProfileModel.fromMap(snap.data()!, uid);
    });
  }

  Stream<UserProgressModel> streamUserProgress(String uid) {
    return _db.collection('progress').doc(uid).snapshots().map((snap) {
      if (!snap.exists || snap.data() == null)
        return UserProgressModel.empty(uid);
      return UserProgressModel.fromMap(snap.data()!, uid);
    });
  }

  Stream<List<PracticeSessionModel>> streamPracticeSessions(String uid,
      {int limit = 25}) {
    return _db
        .collection('practice_sessions')
        .where('userId', isEqualTo: uid)
        .orderBy('createdAt', descending: true)
        .limit(limit)
        .snapshots()
        .map((snap) => snap.docs.map(PracticeSessionModel.fromDoc).toList());
  }

  Stream<int> streamInterviewCount(String uid, {int limit = 20}) {
    return _db
        .collection('interview_sessions')
        .where('userId', isEqualTo: uid)
        .limit(limit)
        .snapshots()
        .map((snap) => snap.docs.length);
  }

  Future<void> updateUserProfile(
    String uid, {
    required String name,
    required String education,
    required String careerGoal,
    required String skillLevel,
    String? photoUrl,
  }) {
    final data = <String, dynamic>{
      'uid': uid,
      'name': name,
      'education': education,
      'careerGoal': careerGoal,
      'skillLevel': skillLevel,
      'updatedAt': FieldValue.serverTimestamp(),
    };
    if (photoUrl != null) {
      data['photoUrl'] = photoUrl;
    }
    return _db.collection('users').doc(uid).set(data, SetOptions(merge: true));
  }

  Future<String> uploadProfilePhoto({
    required String uid,
    required String filePath,
  }) async {
    final file = File(filePath);
    final ext = filePath.split('.').last.toLowerCase();
    final storagePath =
        'users/$uid/profile/avatar_${DateTime.now().millisecondsSinceEpoch}.$ext';
    final ref = _storage.ref(storagePath);
    await ref.putFile(file);
    return ref.getDownloadURL();
  }

  Future<String> uploadAudioFile({
    required String uid,
    required String filePath,
    required String folder,
  }) async {
    final file = File(filePath);
    final ext = filePath.split('.').last.toLowerCase();
    final safeExt = (ext == 'wav' || ext == 'm4a' || ext == 'mp3') ? ext : 'm4a';
    final storagePath =
        'users/$uid/audio/$folder/${DateTime.now().millisecondsSinceEpoch}.$safeExt';
    await _storage.ref(storagePath).putFile(file);
    return storagePath;
  }

  Future<Map<String, String>> uploadLiveRecordingAudio({
    required String uid,
    required String filePath,
  }) async {
    final file = File(filePath);
    final ext = filePath.split('.').last.toLowerCase();
    final safeExt = (ext == 'wav' || ext == 'm4a') ? ext : 'wav';
    final storagePath =
        'users/$uid/audio/live_recording/${DateTime.now().millisecondsSinceEpoch}.$safeExt';
    final ref = _storage.ref(storagePath);
    await ref.putFile(file);
    final downloadUrl = await ref.getDownloadURL();
    return {'storagePath': storagePath, 'downloadUrl': downloadUrl};
  }

  Future<void> deleteStorageFile(String storagePath) async {
    if (storagePath.isEmpty) return;
    try {
      await _storage.ref(storagePath).delete();
    } catch (_) {
      // Ignore if file already deleted or Storage not enabled.
    }
  }
}
