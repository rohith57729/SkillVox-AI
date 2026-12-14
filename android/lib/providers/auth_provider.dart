import 'dart:async';
import 'dart:io';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

import '../core/constants/app_constants.dart';
import '../models/app_models.dart';
import '../services/ai_api_service.dart';
import '../services/firebase_service.dart';

class AppAuthProvider extends ChangeNotifier {
  final FirebaseService firebaseService;
  late final AiApiService aiApiService;

  User? user;
  UserProfileModel? profile;
  UserProgressModel progress = UserProgressModel.empty('');
  List<PracticeSessionModel> recentSessions = [];
  int interviewCount = 0;
  bool isInitialized = false;

  bool backendConnected = false;
  bool backendChecking = true;
  String? backendStatusDetail;

  StreamSubscription<User?>? _authSub;
  StreamSubscription<UserProfileModel?>? _profileSub;
  StreamSubscription<UserProgressModel>? _progressSub;
  StreamSubscription<List<PracticeSessionModel>>? _sessionsSub;
  StreamSubscription<int>? _interviewSub;

  AppAuthProvider({required this.firebaseService}) {
    aiApiService = AiApiService(firebaseService);
    _authSub = firebaseService.authStateChanges.listen(_onAuthChanged);
    _initBackendUrl();
  }

  Future<File?> _getUrlConfigFile() async {
    try {
      final dir = await getApplicationDocumentsDirectory();
      return File('${dir.path}/skillvox_backend_url.txt');
    } catch (_) {
      return null;
    }
  }

  Future<void> _initBackendUrl() async {
    String? savedUrl;
    final file = await _getUrlConfigFile();
    if (file != null && await file.exists()) {
      final raw = (await file.readAsString()).trim();
      if (raw.startsWith('http://') || raw.startsWith('https://')) {
        savedUrl = raw.replaceAll(RegExp(r'/$'), '');
        aiApiService.baseUrl = savedUrl;
      }
    }
    await autoDetectBackend(preferredUrl: savedUrl);
  }

  Future<bool> autoDetectBackend({String? preferredUrl}) async {
    backendChecking = true;
    notifyListeners();

    final candidates = <String>[
      if (preferredUrl != null && preferredUrl.isNotEmpty) preferredUrl,
      ...AppConstants.candidateBackendUrls,
    ].toSet().toList();

    for (final candidate in candidates) {
      final probeService = AiApiService(firebaseService, initialBaseUrl: candidate);
      try {
        final status = await probeService.fetchStatus();
        aiApiService.baseUrl = candidate;
        await _persistBackendUrl(candidate);
        backendConnected = true;
        backendChecking = false;
        final services = (status['services'] as Map<String, dynamic>?) ?? {};
        final llmReady = services['llm_analysis']?['configured'] == true;
        backendStatusDetail =
            'Connected (${llmReady ? "AI Ready" : "LLM key missing"})';
        notifyListeners();
        return true;
      } catch (_) {
        // Try next candidate URL.
      }
    }

    backendConnected = false;
    backendChecking = false;
    backendStatusDetail =
        'Not reachable. Open Settings to enter your PC LAN IP (e.g. ${AppConstants.lanBackendUrl}).';
    notifyListeners();
    return false;
  }

  Future<void> _persistBackendUrl(String url) async {
    final file = await _getUrlConfigFile();
    if (file != null) {
      await file.writeAsString(url);
    }
  }

  void _onAuthChanged(User? currentUser) {
    _profileSub?.cancel();
    _progressSub?.cancel();
    _sessionsSub?.cancel();
    _interviewSub?.cancel();

    user = currentUser;
    if (currentUser == null) {
      profile = null;
      progress = UserProgressModel.empty('');
      recentSessions = [];
      interviewCount = 0;
      isInitialized = true;
      notifyListeners();
      return;
    }

    isInitialized = true;
    notifyListeners();

    _profileSub = firebaseService.streamUserProfile(currentUser.uid).listen((p) {
      profile = p;
      notifyListeners();
    });

    _progressSub = firebaseService.streamUserProgress(currentUser.uid).listen((prog) {
      progress = prog;
      notifyListeners();
    });

    _sessionsSub = firebaseService.streamPracticeSessions(currentUser.uid).listen((items) {
      recentSessions = items;
      notifyListeners();
    });

    _interviewSub = firebaseService.streamInterviewCount(currentUser.uid).listen((count) {
      interviewCount = count;
      notifyListeners();
    });
  }

  Future<void> updateBackendUrl(String newUrl) async {
    final cleaned = newUrl.trim().replaceAll(RegExp(r'/$'), '');
    if (cleaned.isEmpty) return;
    aiApiService.baseUrl = cleaned;
    await _persistBackendUrl(cleaned);
    await autoDetectBackend(preferredUrl: cleaned);
  }

  @override
  void dispose() {
    _authSub?.cancel();
    _profileSub?.cancel();
    _progressSub?.cancel();
    _sessionsSub?.cancel();
    _interviewSub?.cancel();
    super.dispose();
  }
}
