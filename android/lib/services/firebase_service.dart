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

  Future<UserCredential> signIn(String email, String password) {
    return _auth.signInWithEmailAndPassword(email: email, password: password);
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
    return _auth.sendPasswordResetEmail(email: email);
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
