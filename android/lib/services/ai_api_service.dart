import 'dart:convert';
import 'package:http/http.dart' as http;

import '../core/constants/app_constants.dart';
import 'firebase_service.dart';

class AiApiService {
  final FirebaseService _firebaseService;
  String baseUrl;

  AiApiService(this._firebaseService, {String? initialBaseUrl})
      : baseUrl = (initialBaseUrl ?? AppConstants.defaultBackendUrl)
            .replaceAll(RegExp(r'/$'), '');

  Future<Map<String, String>> _authHeaders() async {
    final token = await _firebaseService.getIdToken();
    if (token == null || token.isEmpty) {
      throw Exception('User must be signed in to contact the AI backend.');
    }
    return {
      'Authorization': 'Bearer $token',
      'Content-Type': 'application/json',
    };
  }

  Future<Map<String, dynamic>> _getJson(String path,
      {bool auth = true, int timeoutSec = 30}) async {
    final headers = auth ? await _authHeaders() : <String, String>{};
    final resp = await http
        .get(Uri.parse('$baseUrl$path'), headers: headers)
        .timeout(Duration(seconds: timeoutSec));
    return _decodeResponse(resp);
  }

  Future<Map<String, dynamic>> _postJson(
    String path,
    Map<String, dynamic> body, {
    int timeoutSec = 45,
  }) async {
    final headers = await _authHeaders();
    final resp = await http
        .post(Uri.parse('$baseUrl$path'),
            headers: headers, body: jsonEncode(body))
        .timeout(Duration(seconds: timeoutSec));
    return _decodeResponse(resp);
  }

  Future<Map<String, dynamic>> fetchStatus() =>
      _getJson('/api/v1/status', auth: false, timeoutSec: 12);

  Future<Map<String, dynamic>> transcribeAudio({
    required String filePath,
    required double durationSeconds,
  }) async {
    final token = await _firebaseService.getIdToken();
    if (token == null || token.isEmpty)
      throw Exception('User must be signed in.');
    final req = http.MultipartRequest(
        'POST', Uri.parse('$baseUrl/api/v1/speech/transcribe'));
    req.headers['Authorization'] = 'Bearer $token';
    req.fields['duration_seconds'] = durationSeconds.toStringAsFixed(1);
    req.files.add(await http.MultipartFile.fromPath('audio', filePath));
    final streamed = await req.send().timeout(const Duration(seconds: 45));
    return _decodeResponse(await http.Response.fromStream(streamed));
  }

  Future<Map<String, dynamic>> analyzeCommunication({
    required String question,
    required String transcript,
    required double durationSeconds,
    String? audioStoragePath,
  }) =>
      _postJson('/api/v1/analysis/communication', {
        'question': question,
        'transcript': transcript,
        'duration_seconds': durationSeconds,
        'audio_storage_path': audioStoragePath,
        'save_session': true,
      });

  Future<Map<String, dynamic>> analyzeGrammar(
          {required String text, String? question}) =>
      _postJson('/api/v1/analysis/grammar',
          {'text': text, 'question': question, 'save_session': true});

  Future<Map<String, dynamic>> assessPronunciation({
    required String filePath,
    required String expectedText,
  }) async {
    final token = await _firebaseService.getIdToken();
    if (token == null || token.isEmpty)
      throw Exception('User must be signed in.');
    final req = http.MultipartRequest(
        'POST', Uri.parse('$baseUrl/api/v1/speech/pronunciation'));
    req.headers['Authorization'] = 'Bearer $token';
    req.fields['expected_text'] = expectedText;
    req.files.add(await http.MultipartFile.fromPath('audio', filePath));
    final streamed = await req.send().timeout(const Duration(seconds: 45));
    return _decodeResponse(await http.Response.fromStream(streamed));
  }

  Future<List<Map<String, dynamic>>> fetchInterviewQuestions(
      {String category = 'all'}) async {
    final data = await _getJson(
        '/api/v1/interview/questions?category=$category',
        auth: false,
        timeoutSec: 15);
    return ((data['questions'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
  }

  Future<Map<String, dynamic>> evaluateInterview({
    required String category,
    required String question,
    required String answerTranscript,
    required double durationSeconds,
  }) =>
      _postJson('/api/v1/interview/evaluate', {
        'category': category,
        'question': question,
        'answer_transcript': answerTranscript,
        'duration_seconds': durationSeconds,
        'save_session': true,
      });

  // --- 7 Advanced Modules ---
  Future<Map<String, dynamic>> fetchWeaknessReport({bool refresh = false}) =>
      _getJson('/api/v1/weakness/me?refresh=$refresh', timeoutSec: 45);

  Future<Map<String, dynamic>> prepareResumeInterview({
    required String filePath,
    required String jobDescription,
  }) async {
    final token = await _firebaseService.getIdToken();
    if (token == null || token.isEmpty)
      throw Exception('User must be signed in.');
    final req = http.MultipartRequest(
        'POST', Uri.parse('$baseUrl/api/v1/resume-interview/prepare'));
    req.headers['Authorization'] = 'Bearer $token';
    req.fields['job_description'] = jobDescription;
    req.files.add(await http.MultipartFile.fromPath('resume', filePath));
    final streamed = await req.send().timeout(const Duration(seconds: 45));
    return _decodeResponse(await http.Response.fromStream(streamed));
  }

  Future<Map<String, dynamic>> evaluateResumeInterview({
    required String jobDescription,
    required List<String> resumeSkills,
    required List<Map<String, dynamic>> answers,
  }) =>
      _postJson('/api/v1/resume-interview/evaluate', {
        'job_description': jobDescription,
        'resume_skills': resumeSkills,
        'answers': answers,
        'save_session': true,
      });

  Future<List<String>> fetchGDTopics() async {
    final data = await _getJson('/api/v1/group-discussion/topics',
        auth: false, timeoutSec: 15);
    return ((data['topics'] as List<dynamic>?) ?? [])
        .map((e) => e.toString())
        .toList();
  }

  Future<Map<String, dynamic>> startGroupDiscussion(
          {required String topic, required String userStance}) =>
      _postJson('/api/v1/group-discussion/start',
          {'topic': topic, 'user_stance': userStance});

  Future<Map<String, dynamic>> respondInGroupDiscussion({
    required String topic,
    required List<Map<String, dynamic>> participants,
    required List<Map<String, dynamic>> history,
    required String userMessage,
  }) =>
      _postJson('/api/v1/group-discussion/respond', {
        'topic': topic,
        'participants': participants,
        'history': history,
        'user_message': userMessage,
      });

  Future<Map<String, dynamic>> evaluateGroupDiscussion({
    required String topic,
    required List<Map<String, dynamic>> history,
  }) =>
      _postJson('/api/v1/group-discussion/evaluate',
          {'topic': topic, 'history': history, 'save_session': true});

  Future<Map<String, dynamic>> fetchComparison({bool saveSnapshot = false}) =>
      _getJson('/api/v1/comparison/me?save_snapshot=$saveSnapshot');

  Future<Map<String, dynamic>> fetchDailyChallenges({bool refresh = false}) =>
      _getJson('/api/v1/challenges/daily?refresh=$refresh', timeoutSec: 45);

  Future<Map<String, dynamic>> completeDailyChallenge({
    required String challengeId,
    required String challengeType,
    required String prompt,
    required String responseText,
    required double durationSeconds,
  }) =>
      _postJson('/api/v1/challenges/complete', {
        'challenge_id': challengeId,
        'challenge_type': challengeType,
        'prompt': prompt,
        'response_text': responseText,
        'duration_seconds': durationSeconds,
      });

  Future<Map<String, dynamic>> analyzeStar(
          {required String question, required String answerText}) =>
      _postJson('/api/v1/star/analyze', {
        'question': question,
        'answer_text': answerText,
        'save_session': true
      });

  Future<Map<String, dynamic>> translateRegional({
    required String sourceLanguage,
    required String sourceText,
    String context = 'professional communication',
  }) =>
      _postJson('/api/v1/regional/translate', {
        'source_language': sourceLanguage,
        'source_text': sourceText,
        'context': context,
      });

  Future<Map<String, dynamic>> evaluateRegionalSpeech({
    required String sourceLanguage,
    required String sourceText,
    required String targetEnglish,
    required String spokenTranscript,
    required double durationSeconds,
  }) async {
    final token = await _firebaseService.getIdToken();
    if (token == null || token.isEmpty)
      throw Exception('User must be signed in.');
    final resp = await http.post(
      Uri.parse('$baseUrl/api/v1/regional/evaluate-speech'),
      headers: {'Authorization': 'Bearer $token'},
      body: {
        'source_language': sourceLanguage,
        'source_text': sourceText,
        'target_english': targetEnglish,
        'spoken_transcript': spokenTranscript,
        'duration_seconds': durationSeconds.toStringAsFixed(1),
      },
    ).timeout(const Duration(seconds: 45));
    return _decodeResponse(resp);
  }

  // --- Multilingual, Yoodli, ELSA Platform Upgrade ---
  Future<List<Map<String, dynamic>>> fetchLanguageCapabilities() async {
    final data = await _getJson('/api/v1/languages/capabilities',
        auth: false, timeoutSec: 15);
    return ((data['languages'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
  }

  Future<Map<String, dynamic>> saveLanguagePreferences({
    required String nativeLanguage,
    required String targetLanguage,
    required String englishAccent,
  }) async {
    final headers = await _authHeaders();
    final resp = await http
        .put(
          Uri.parse('$baseUrl/api/v1/languages/preferences'),
          headers: headers,
          body: jsonEncode({
            'native_language': nativeLanguage,
            'target_language': targetLanguage,
            'english_accent': englishAccent,
            'explanation_in_native': true,
          }),
        )
        .timeout(const Duration(seconds: 20));
    return _decodeResponse(resp);
  }

  Future<Map<String, dynamic>> runBilingualTutor({
    required String nativeLanguage,
    required String targetLanguage,
    required String mode,
    required String userMessage,
  }) =>
      _postJson('/api/v1/languages/tutor', {
        'native_language': nativeLanguage,
        'target_language': targetLanguage,
        'mode': mode,
        'user_message': userMessage,
        'history': [],
      });

  Future<Map<String, dynamic>> fetchSpeechAnalytics({
    required String transcript,
    required double durationSeconds,
  }) =>
      _postJson('/api/v1/analytics/speech',
          {'transcript': transcript, 'duration_seconds': durationSeconds},
          timeoutSec: 20);

  Future<List<Map<String, dynamic>>> fetchRecordings({
    String search = '',
    String sessionType = 'all',
  }) async {
    final data = await _getJson(
      '/api/v1/recordings?search=${Uri.encodeComponent(search)}&session_type=${Uri.encodeComponent(sessionType)}',
      timeoutSec: 20,
    );
    return ((data['recordings'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
  }

  Future<void> renameRecording(String sessionId, String title) async {
    final headers = await _authHeaders();
    final resp = await http
        .patch(Uri.parse('$baseUrl/api/v1/recordings/$sessionId'),
            headers: headers, body: jsonEncode({'title': title}))
        .timeout(const Duration(seconds: 15));
    _decodeResponse(resp);
  }

  Future<void> deleteRecording(String sessionId) async {
    final headers = await _authHeaders();
    final resp = await http
        .delete(Uri.parse('$baseUrl/api/v1/recordings/$sessionId'),
            headers: headers)
        .timeout(const Duration(seconds: 15));
    _decodeResponse(resp);
  }

  Future<Map<String, dynamic>> fetchPersonas() =>
      _getJson('/api/v1/roleplay/personas', timeoutSec: 20);

  Future<Map<String, dynamic>> createCustomPersona({
    required String name,
    required String role,
    required String personality,
    String difficulty = 'intermediate',
  }) =>
      _postJson('/api/v1/roleplay/personas', {
        'name': name,
        'role': role,
        'personality': personality,
        'communication_style': 'adaptive',
        'difficulty': difficulty,
        'speaking_behavior': 'asks dynamic follow-up questions',
      });

  Future<Map<String, dynamic>> sendRoleplayTurn({
    required String scenario,
    required String mode,
    required Map<String, dynamic> persona,
    required List<Map<String, String>> history,
    required String userMessage,
    String targetLanguage = 'English',
  }) =>
      _postJson('/api/v1/roleplay/turn', {
        'scenario': scenario,
        'mode': mode,
        'target_language': targetLanguage,
        'persona': persona,
        'history': history,
        'user_message': userMessage,
      });

  Future<Map<String, dynamic>> evaluateRoleplay({
    required String scenario,
    required String mode,
    required String personaName,
    required List<Map<String, String>> history,
  }) =>
      _postJson('/api/v1/roleplay/evaluate', {
        'scenario': scenario,
        'mode': mode,
        'persona_name': personaName,
        'history': history,
        'save_session': true,
      });

  Future<Map<String, dynamic>> evaluatePresentation({
    required String title,
    required String transcript,
    required double durationSeconds,
    required double targetDurationSeconds,
    required String presentationType,
  }) =>
      _postJson('/api/v1/roleplay/presentation-evaluate', {
        'title': title,
        'transcript': transcript,
        'duration_seconds': durationSeconds,
        'target_duration_seconds': targetDurationSeconds,
        'presentation_type': presentationType,
        'save_session': true,
      });

  Future<Map<String, dynamic>> fetchLearningPath() =>
      _getJson('/api/v1/coach/learning-path', timeoutSec: 45);

  Future<Map<String, dynamic>> analyzeElsaPhonetics({
    required String text,
    required String accent,
    String? spokenTranscript,
  }) =>
      _postJson('/api/v1/elsa/phonetics', {
        'text': text,
        'accent': accent,
        'spoken_transcript': spokenTranscript,
      });

  Future<Map<String, dynamic>> fetchDailyVocabulary(
          {required String topic, required String level}) =>
      _getJson(
          '/api/v1/elsa/vocabulary?topic=${Uri.encodeComponent(topic)}&level=$level',
          timeoutSec: 45);

  Future<List<Map<String, dynamic>>> fetchStudySets() async {
    final data = await _getJson('/api/v1/study-sets', timeoutSec: 20);
    return ((data['study_sets'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
  }

  Future<void> createStudySet(
          {required String title,
          required String term,
          required String meaning}) =>
      _postJson('/api/v1/study-sets', {
        'title': title,
        'language': 'English',
        'items': [
          {'term': term, 'meaning': meaning, 'example': ''}
        ],
      });

  Future<Map<String, dynamic>> evaluateExam({
    required String exam,
    required String prompt,
    required String responseText,
    required double durationSeconds,
  }) =>
      _postJson('/api/v1/elsa/exam-evaluate', {
        'exam': exam,
        'task_type': 'speaking',
        'prompt': prompt,
        'response_text': responseText,
        'duration_seconds': durationSeconds,
      });

  // --- Advanced Communication Lab (8 Features) ---
  Future<Map<String, dynamic>> startDebate(
          {required String topic, required String userStance}) =>
      _postJson('/api/v1/lab/debate/start', {
        'category': 'Technology',
        'topic': topic,
        'user_stance': userStance
      });

  Future<Map<String, dynamic>> sendDebateTurn({
    required String topic,
    required String userStance,
    required List<Map<String, String>> history,
    required String userArgument,
  }) =>
      _postJson('/api/v1/lab/debate/turn', {
        'topic': topic,
        'user_stance': userStance,
        'history': history,
        'user_argument': userArgument,
      });

  Future<Map<String, dynamic>> evaluateDebate({
    required String topic,
    required String userStance,
    required List<Map<String, String>> history,
  }) =>
      _postJson('/api/v1/lab/debate/evaluate',
          {'topic': topic, 'user_stance': userStance, 'history': history});

  Future<Map<String, dynamic>> fetchImpromptuTopic() =>
      _getJson('/api/v1/lab/impromptu/topic');

  Future<Map<String, dynamic>> evaluateImpromptu60s({
    required String topic,
    required String transcript,
    required double durationSeconds,
  }) =>
      _postJson('/api/v1/lab/impromptu/evaluate', {
        'topic': topic,
        'transcript': transcript,
        'duration_seconds': durationSeconds,
      });

  Future<Map<String, dynamic>> generateListening(
          {required String difficulty, required String context}) =>
      _postJson('/api/v1/lab/listening/generate',
          {'difficulty': difficulty, 'context': context});

  Future<Map<String, dynamic>> evaluateListening({
    required String difficulty,
    required String passage,
    required List<Map<String, dynamic>> mcqAnswers,
    required String spokenQuestion,
    required String spokenUserAnswer,
  }) =>
      _postJson('/api/v1/lab/listening/evaluate', {
        'difficulty': difficulty,
        'passage': passage,
        'mcq_answers': mcqAnswers,
        'spoken_question': spokenQuestion,
        'spoken_user_answer': spokenUserAnswer,
      });

  Future<Map<String, dynamic>> sendVivaTurn({
    required String projectTitle,
    required String subject,
    required List<Map<String, String>> history,
    required String userAnswer,
  }) =>
      _postJson('/api/v1/lab/viva/turn', {
        'project_title': projectTitle,
        'subject': subject,
        'history': history,
        'user_answer': userAnswer,
      });

  Future<Map<String, dynamic>> evaluateViva({
    required String projectTitle,
    required String subject,
    required List<Map<String, String>> history,
  }) =>
      _postJson('/api/v1/lab/viva/evaluate', {
        'project_title': projectTitle,
        'subject': subject,
        'history': history
      });

  Future<Map<String, dynamic>> fetchDigitalTwin({bool refresh = false}) =>
      _getJson('/api/v1/lab/digital-twin?refresh=$refresh', timeoutSec: 45);

  Future<Map<String, dynamic>> sendSalaryTurn({
    required String role,
    required String offeredSalary,
    required String targetSalary,
    required List<Map<String, String>> history,
    required String userMessage,
  }) =>
      _postJson('/api/v1/lab/salary/turn', {
        'role': role,
        'offered_salary': offeredSalary,
        'target_salary': targetSalary,
        'history': history,
        'user_message': userMessage,
      });

  Future<Map<String, dynamic>> evaluateSalary({
    required String role,
    required String offeredSalary,
    required String targetSalary,
    required List<Map<String, String>> history,
  }) =>
      _postJson('/api/v1/lab/salary/evaluate', {
        'role': role,
        'offered_salary': offeredSalary,
        'target_salary': targetSalary,
        'history': history,
      });

  Future<Map<String, dynamic>> startMeeting(String scenario) =>
      _postJson('/api/v1/lab/meeting/start', {'scenario': scenario});

  Future<Map<String, dynamic>> sendMeetingTurn({
    required String scenario,
    required List<Map<String, String>> participants,
    required List<Map<String, String>> history,
    required String userMessage,
  }) =>
      _postJson('/api/v1/lab/meeting/turn', {
        'scenario': scenario,
        'participants': participants,
        'history': history,
        'user_message': userMessage,
      });

  Future<Map<String, dynamic>> evaluateMeeting({
    required String scenario,
    required List<Map<String, String>> history,
  }) =>
      _postJson('/api/v1/lab/meeting/evaluate',
          {'scenario': scenario, 'history': history});

  Future<List<Map<String, dynamic>>> fetchLabReports(
      {String module = 'all'}) async {
    final data = await _getJson(
      '/api/v1/lab/reports?module=${Uri.encodeComponent(module)}',
      timeoutSec: 20,
    );
    return ((data['reports'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
  }

  Future<void> deleteLabReport(String reportId) async {
    final headers = await _authHeaders();
    final resp = await http
        .delete(Uri.parse('$baseUrl/api/v1/lab/reports/$reportId'),
            headers: headers)
        .timeout(const Duration(seconds: 15));
    _decodeResponse(resp);
  }

  // --- Live Voice Recording & Speech Analysis ---
  Future<Map<String, dynamic>> fetchLiveRecordingTopics() =>
      _getJson('/api/v1/live-recording/topics', auth: false, timeoutSec: 15);

  Future<Map<String, dynamic>> analyzeLiveRecording({
    required String topicCategory,
    required String topic,
    required String transcript,
    required double durationSeconds,
    String? filePath,
    String? audioStoragePath,
    String? audioUrl,
  }) async {
    final token = await _firebaseService.getIdToken();
    if (token == null || token.isEmpty) {
      throw Exception('User must be signed in.');
    }
    final req = http.MultipartRequest(
        'POST', Uri.parse('$baseUrl/api/v1/live-recording/analyze'));
    req.headers['Authorization'] = 'Bearer $token';
    req.fields['topic_category'] = topicCategory;
    req.fields['topic'] = topic;
    req.fields['transcript'] = transcript;
    req.fields['duration_seconds'] = durationSeconds.toStringAsFixed(1);
    req.fields['save_session'] = 'true';
    if (audioStoragePath != null && audioStoragePath.isNotEmpty) {
      req.fields['audio_storage_path'] = audioStoragePath;
    }
    if (audioUrl != null && audioUrl.isNotEmpty) {
      req.fields['audio_url'] = audioUrl;
    }
    if (filePath != null && filePath.isNotEmpty) {
      req.files.add(await http.MultipartFile.fromPath('audio', filePath));
    }
    final streamed = await req.send().timeout(const Duration(seconds: 60));
    return _decodeResponse(await http.Response.fromStream(streamed));
  }

  Future<Map<String, dynamic>> fetchLiveRecordingHistory() =>
      _getJson('/api/v1/live-recording/history', timeoutSec: 25);

  Future<void> deleteLiveRecording(String sessionId) async {
    final headers = await _authHeaders();
    final resp = await http
        .delete(Uri.parse('$baseUrl/api/v1/live-recording/$sessionId'),
            headers: headers)
        .timeout(const Duration(seconds: 15));
    _decodeResponse(resp);
  }

  Map<String, dynamic> _decodeResponse(http.Response resp) {
    final decoded = jsonDecode(resp.body) as Map<String, dynamic>;
    if (resp.statusCode >= 400) {
      throw Exception(
          decoded['detail'] ?? 'Request failed (${resp.statusCode})');
    }
    return decoded;
  }
}
