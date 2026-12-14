import 'package:cloud_firestore/cloud_firestore.dart';

class UserProfileModel {
  final String uid;
  final String name;
  final String email;
  final String education;
  final String careerGoal;
  final String skillLevel;
  final String? photoUrl;

  const UserProfileModel({
    required this.uid,
    required this.name,
    required this.email,
    required this.education,
    required this.careerGoal,
    required this.skillLevel,
    this.photoUrl,
  });

  factory UserProfileModel.fromMap(Map<String, dynamic> data, String uid) {
    return UserProfileModel(
      uid: uid,
      name: (data['name'] ?? '') as String,
      email: (data['email'] ?? '') as String,
      education: (data['education'] ?? '') as String,
      careerGoal: (data['careerGoal'] ?? '') as String,
      skillLevel: (data['skillLevel'] ?? 'beginner') as String,
      photoUrl: data['photoUrl'] as String?,
    );
  }
}

class UserProgressModel {
  final String userId;
  final double grammarScore;
  final double fluencyScore;
  final double vocabularyScore;
  final double clarityScore;
  final double overallScore;
  final int completedSessions;

  const UserProgressModel({
    required this.userId,
    required this.grammarScore,
    required this.fluencyScore,
    required this.vocabularyScore,
    required this.clarityScore,
    required this.overallScore,
    required this.completedSessions,
  });

  factory UserProgressModel.empty(String uid) => UserProgressModel(
        userId: uid,
        grammarScore: 0,
        fluencyScore: 0,
        vocabularyScore: 0,
        clarityScore: 0,
        overallScore: 0,
        completedSessions: 0,
      );

  factory UserProgressModel.fromMap(Map<String, dynamic> data, String uid) {
    return UserProgressModel(
      userId: uid,
      grammarScore: _toDouble(data['grammarScore']),
      fluencyScore: _toDouble(data['fluencyScore']),
      vocabularyScore: _toDouble(data['vocabularyScore']),
      clarityScore: _toDouble(data['clarityScore']),
      overallScore: _toDouble(data['overallScore']),
      completedSessions: (data['completedSessions'] ?? 0) as int,
    );
  }
}

class PracticeSessionModel {
  final String sessionId;
  final String type;
  final String question;
  final String transcribedText;
  final double? overallScore;
  final double? grammarScore;
  final DateTime createdAt;

  const PracticeSessionModel({
    required this.sessionId,
    required this.type,
    required this.question,
    required this.transcribedText,
    this.overallScore,
    this.grammarScore,
    required this.createdAt,
  });

  factory PracticeSessionModel.fromDoc(
      DocumentSnapshot<Map<String, dynamic>> doc) {
    final data = doc.data() ?? {};
    final scores = (data['scores'] as Map<String, dynamic>?) ?? {};
    final ts = data['createdAt'];
    final date = ts is Timestamp ? ts.toDate() : DateTime.now();

    return PracticeSessionModel(
      sessionId: doc.id,
      type: (data['type'] ?? 'communication') as String,
      question: (data['question'] ?? '') as String,
      transcribedText: (data['transcribedText'] ?? '') as String,
      overallScore:
          scores['overall'] != null ? _toDouble(scores['overall']) : null,
      grammarScore:
          scores['grammar'] != null ? _toDouble(scores['grammar']) : null,
      createdAt: date,
    );
  }
}

class SpeakingMetricsModel {
  final double durationSeconds;
  final int wordCount;
  final double wordsPerMinute;
  final int fillerWordCount;
  final List<String> fillerWordsFound;
  final String pacingFeedback;

  const SpeakingMetricsModel({
    required this.durationSeconds,
    required this.wordCount,
    required this.wordsPerMinute,
    required this.fillerWordCount,
    required this.fillerWordsFound,
    required this.pacingFeedback,
  });

  factory SpeakingMetricsModel.fromJson(Map<String, dynamic> json) {
    return SpeakingMetricsModel(
      durationSeconds: _toDouble(json['duration_seconds']),
      wordCount: (json['word_count'] ?? 0) as int,
      wordsPerMinute: _toDouble(json['words_per_minute']),
      fillerWordCount: (json['filler_word_count'] ?? 0) as int,
      fillerWordsFound: ((json['filler_words_found'] as List<dynamic>?) ?? [])
          .map((e) => e.toString())
          .toList(),
      pacingFeedback: (json['pacing_feedback'] ?? '') as String,
    );
  }
}

class GrammarErrorModel {
  final String original;
  final String correction;
  final String explanation;

  const GrammarErrorModel({
    required this.original,
    required this.correction,
    required this.explanation,
  });

  factory GrammarErrorModel.fromJson(Map<String, dynamic> json) {
    return GrammarErrorModel(
      original: (json['original'] ?? '') as String,
      correction: (json['correction'] ?? '') as String,
      explanation: (json['explanation'] ?? '') as String,
    );
  }
}

class CommunicationScoresModel {
  final double grammar;
  final double vocabulary;
  final double fluency;
  final double clarity;
  final double relevance;
  final double overall;

  const CommunicationScoresModel({
    required this.grammar,
    required this.vocabulary,
    required this.fluency,
    required this.clarity,
    required this.relevance,
    required this.overall,
  });

  factory CommunicationScoresModel.fromJson(Map<String, dynamic> json) {
    return CommunicationScoresModel(
      grammar: _toDouble(json['grammar']),
      vocabulary: _toDouble(json['vocabulary']),
      fluency: _toDouble(json['fluency']),
      clarity: _toDouble(json['clarity']),
      relevance: _toDouble(json['relevance']),
      overall: _toDouble(json['overall']),
    );
  }
}

double _toDouble(dynamic value) {
  if (value is num) return value.toDouble();
  return double.tryParse(value?.toString() ?? '') ?? 0.0;
}
