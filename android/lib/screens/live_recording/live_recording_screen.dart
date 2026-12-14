import 'dart:async';
import 'dart:io';

import 'package:audioplayers/audioplayers.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/live_recording_service.dart';
import '../../widgets/common_widgets.dart';

class LiveRecordingScreen extends StatefulWidget {
  const LiveRecordingScreen({super.key});

  @override
  State<LiveRecordingScreen> createState() => _LiveRecordingScreenState();
}

class _LiveRecordingScreenState extends State<LiveRecordingScreen> {
  static const Map<String, List<String>> _defaultTopics = {
    'interviews': [
      'Tell me about yourself, your technical strengths, and the role you are targeting.',
      'Describe a challenging bug or project problem you solved and what impact it made.',
      'Tell me about a time you received critical feedback and how you improved from it.',
    ],
    'presentations': [
      'Deliver a 60-second elevator pitch for your final-year project or startup idea.',
      'Explain a complex technical concept in clear language for a non-technical audience.',
      'Present the business value and architecture of an application you built recently.',
    ],
    'debates': [
      'Should AI coding assistants be allowed in university exams and technical interviews?',
      'Remote work vs hybrid office collaboration: which builds stronger early-career teams?',
      'Should soft skills carry equal weight to technical skills in engineering hiring?',
    ],
    'general': [
      'Speak for 45-60 seconds about a habit or skill that transformed your productivity.',
      'Describe how clear communication helped prevent a misunderstanding in a team.',
      'Share your short-term learning goals for the next 90 days and how you track progress.',
    ],
  };

  static const Map<String, String> _categoryLabels = {
    'interviews': 'Interviews',
    'presentations': 'Presentations',
    'debates': 'Debates',
    'general': 'General Speaking',
  };

  final LiveRecordingService _recorder = LiveRecordingService();
  final AudioPlayer _player = AudioPlayer();
  final TextEditingController _topicCtrl = TextEditingController(
    text: _defaultTopics['interviews']!.first,
  );
  final TextEditingController _transcriptCtrl = TextEditingController();

  Map<String, List<String>> _topicsMap = _defaultTopics;
  String _category = 'interviews';

  Timer? _liveSttTimer;
  bool _liveSttInFlight = false;
  bool _transcribing = false;
  bool _analyzing = false;
  bool _loadingHistory = true;
  bool _playingLocal = false;
  String? _playingHistoryId;

  String? _wavPath;
  String? _error;

  Map<String, dynamic>? _analysis;
  Map<String, dynamic>? _beforeAfter;
  List<Map<String, dynamic>> _history = [];

  StreamSubscription<void>? _playerCompleteSub;

  @override
  void initState() {
    super.initState();
    _playerCompleteSub = _player.onPlayerComplete.listen((_) {
      if (mounted) {
        setState(() {
          _playingLocal = false;
          _playingHistoryId = null;
        });
      }
    });
    _loadInitial();
  }

  @override
  void dispose() {
    _liveSttTimer?.cancel();
    _playerCompleteSub?.cancel();
    _player.dispose();
    _recorder.dispose();
    _topicCtrl.dispose();
    _transcriptCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadInitial() async {
    final api = context.read<AppAuthProvider>().aiApiService;
    try {
      final res = await api.fetchLiveRecordingTopics();
      final cats = res['categories'] as Map<String, dynamic>?;
      if (cats != null && mounted) {
        final parsed = <String, List<String>>{};
        for (final entry in cats.entries) {
          parsed[entry.key] =
              ((entry.value as List<dynamic>?) ?? []).map((e) => e.toString()).toList();
        }
        setState(() {
          _topicsMap = parsed.isNotEmpty ? parsed : _defaultTopics;
          final list = _topicsMap[_category] ?? _defaultTopics['interviews']!;
          if (list.isNotEmpty) _topicCtrl.text = list.first;
        });
      }
    } catch (_) {}
    await _refreshHistory();
  }

  Future<void> _refreshHistory() async {
    if (mounted) setState(() => _loadingHistory = true);
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      final res = await api.fetchLiveRecordingHistory();
      if (!mounted) return;
      setState(() {
        _history = ((res['recordings'] as List<dynamic>?) ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
        _beforeAfter = res['before_after'] as Map<String, dynamic>?;
      });
    } catch (_) {
      // Keep UI functional even if backend offline briefly.
    } finally {
      if (mounted) setState(() => _loadingHistory = false);
    }
  }

  String _formatTimer(double seconds) {
    final mins = (seconds ~/ 60).toString().padLeft(2, '0');
    final secs = (seconds.floor() % 60).toString().padLeft(2, '0');
    final tenths = ((seconds * 10).floor() % 10).toString();
    return '$mins:$secs.$tenths';
  }

  Future<void> _startRecording() async {
    await _stopPlayback();
    setState(() {
      _error = null;
      _analysis = null;
      _wavPath = null;
      _transcriptCtrl.clear();
    });
    try {
      await _recorder.start(
        onUpdate: () {
          if (mounted) setState(() {});
        },
        onError: (msg) {
          _liveSttTimer?.cancel();
          if (mounted) setState(() => _error = msg);
        },
      );

      // Periodic real-time speech-to-text streaming every 4 seconds
      _liveSttTimer?.cancel();
      _liveSttTimer = Timer.periodic(const Duration(seconds: 4), (_) {
        _processLiveSttChunk();
      });
      if (mounted) setState(() {});
    } catch (err) {
      if (mounted) {
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
      }
    }
  }

  Future<void> _processLiveSttChunk() async {
    if (!_recorder.isRecording || _recorder.isPaused || _liveSttInFlight) return;
    _liveSttInFlight = true;
    String? tempPath;
    try {
      tempPath = await _recorder.popLiveChunkWavFile();
      if (tempPath == null || !mounted) return;
      final stt = await context
          .read<AppAuthProvider>()
          .aiApiService
          .transcribeAudio(filePath: tempPath, durationSeconds: 4.0);
      final piece = (stt['transcript'] ?? '').toString().trim();
      if (piece.isNotEmpty && mounted) {
        final existing = _transcriptCtrl.text.trim();
        _transcriptCtrl.text =
            existing.isEmpty ? piece : '$existing $piece'.replaceAll(RegExp(r'\s+'), ' ');
      }
    } catch (_) {
      // Ignore transient chunk error; full transcription runs on stop if needed.
    } finally {
      _liveSttInFlight = false;
      if (tempPath != null) {
        try {
          await File(tempPath).delete();
        } catch (_) {}
      }
    }
  }

  Future<void> _pauseRecording() async {
    await _recorder.pause();
    if (mounted) setState(() {});
  }

  Future<void> _resumeRecording() async {
    await _recorder.resume();
    if (mounted) setState(() {});
  }

  Future<void> _stopRecording() async {
    _liveSttTimer?.cancel();
    final path = await _recorder.stop();
    if (!mounted) return;
    setState(() => _wavPath = path);
    if (path != null) {
      await _transcribeFullAudio(path);
    }
  }

  Future<void> _transcribeFullAudio(String path) async {
    setState(() {
      _transcribing = true;
      _error = null;
    });
    try {
      final stt = await context
          .read<AppAuthProvider>()
          .aiApiService
          .transcribeAudio(
            filePath: path,
            durationSeconds: _recorder.durationSeconds,
          );
      if (!mounted) return;
      final text = (stt['transcript'] ?? '').toString().trim();
      if (text.isNotEmpty) {
        _transcriptCtrl.text = text;
      } else if (stt['setup_message'] != null) {
        setState(() => _error = stt['setup_message'].toString());
      } else if (_transcriptCtrl.text.trim().isEmpty) {
        setState(() => _error =
            'No intelligible speech detected in the recording. You can try again or edit text.');
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _transcribing = false);
    }
  }

  Future<void> _resetRecording() async {
    _liveSttTimer?.cancel();
    await _stopPlayback();
    _recorder.reset();
    setState(() {
      _wavPath = null;
      _transcriptCtrl.clear();
      _analysis = null;
      _error = null;
    });
  }

  Future<void> _stopPlayback() async {
    try {
      await _player.stop();
    } catch (_) {}
    if (mounted) {
      setState(() {
        _playingLocal = false;
        _playingHistoryId = null;
      });
    }
  }

  Future<void> _toggleLocalPlay() async {
    if (_wavPath == null) return;
    if (_playingLocal) {
      await _stopPlayback();
      return;
    }
    await _stopPlayback();
    try {
      await _player.play(DeviceFileSource(_wavPath!));
      if (mounted) setState(() => _playingLocal = true);
    } catch (err) {
      if (mounted) setState(() => _error = 'Audio playback failed: $err');
    }
  }

  Future<void> _toggleHistoryPlay(String sessionId, String url) async {
    if (_playingHistoryId == sessionId) {
      await _stopPlayback();
      return;
    }
    await _stopPlayback();
    try {
      await _player.play(UrlSource(url));
      if (mounted) setState(() => _playingHistoryId = sessionId);
    } catch (err) {
      if (mounted) setState(() => _error = 'Playback failed: $err');
    }
  }

  Future<void> _analyzeAndSave() async {
    final transcript = _transcriptCtrl.text.trim();
    if (transcript.isEmpty && _wavPath == null) {
      setState(() => _error = 'Please record your voice or enter transcript text first.');
      return;
    }
    final auth = context.read<AppAuthProvider>();
    if (auth.user == null) {
      setState(() => _error = 'Please sign in first.');
      return;
    }

    setState(() {
      _analyzing = true;
      _error = null;
    });

    String? storagePath;
    String? downloadUrl;
    if (_wavPath != null) {
      try {
        final uploaded = await auth.firebaseService.uploadLiveRecordingAudio(
          uid: auth.user!.uid,
          filePath: _wavPath!,
        );
        storagePath = uploaded['storagePath'];
        downloadUrl = uploaded['downloadUrl'];
      } catch (_) {
        // Continue saving transcript and AI report to Firestore when Cloud Storage is unavailable.
      }
    }

    try {
      final res = await auth.aiApiService.analyzeLiveRecording(
        topicCategory: _category,
        topic: _topicCtrl.text.trim().isEmpty ? 'Free Speaking' : _topicCtrl.text.trim(),
        transcript: transcript,
        durationSeconds: _recorder.durationSeconds > 0 ? _recorder.durationSeconds : 5.0,
        filePath: _wavPath,
        audioStoragePath: storagePath,
        audioUrl: downloadUrl,
      );
      if (!mounted) return;
      setState(() {
        _analysis = res;
        if ((res['transcript'] ?? '').toString().isNotEmpty && _transcriptCtrl.text.isEmpty) {
          _transcriptCtrl.text = res['transcript'].toString();
        }
        if (res['before_after'] is Map) {
          _beforeAfter = Map<String, dynamic>.from(res['before_after'] as Map);
        }
      });
      await _refreshHistory();
    } catch (err) {
      if (mounted) {
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _analyzing = false);
    }
  }

  Future<void> _deleteSaved(String sessionId, String? storagePath) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Recording'),
        content: const Text('Delete this saved live recording and AI analysis permanently?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Delete', style: TextStyle(color: AppColors.errorRose)),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    try {
      final auth = context.read<AppAuthProvider>();
      if (storagePath != null && storagePath.isNotEmpty) {
        await auth.firebaseService.deleteStorageFile(storagePath);
      }
      await auth.aiApiService.deleteLiveRecording(sessionId);
      await _refreshHistory();
    } catch (err) {
      if (mounted) {
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
      }
    }
  }

  List<TextSpan> _buildHighlightedSpans(
    String transcript,
    List<String> fillers,
    List<Map<String, dynamic>> errors,
  ) {
    final fillerSet = fillers.map((e) => e.toLowerCase()).toSet();
    final mistakes = errors
        .map((e) => (e['original'] ?? '').toString().trim())
        .where((s) => s.length > 1)
        .toList();

    final spans = <TextSpan>[];
    var cursor = 0;
    final lower = transcript.toLowerCase();

    // Find non-overlapping mistake ranges first
    final mistakeRanges = <({int start, int end})>[];
    for (final phrase in mistakes) {
      final idx = lower.indexOf(phrase.toLowerCase());
      if (idx >= 0) {
        final overlaps = mistakeRanges.any((r) => idx < r.end && (idx + phrase.length) > r.start);
        if (!overlaps) {
          mistakeRanges.add((start: idx, end: idx + phrase.length));
        }
      }
    }
    mistakeRanges.sort((a, b) => a.start.compareTo(b.start));

    void addFillerAnnotated(String segment) {
      final reg = RegExp(r"\b[\w']+\b");
      var last = 0;
      for (final match in reg.allMatches(segment)) {
        if (match.start > last) {
          spans.add(TextSpan(text: segment.substring(last, match.start)));
        }
        final word = match.group(0)!;
        if (fillerSet.contains(word.toLowerCase())) {
          spans.add(
            TextSpan(
              text: word,
              style: const TextStyle(
                backgroundColor: Color(0xFFFEF3C7),
                color: Color(0xFF92400E),
                fontWeight: FontWeight.w600,
              ),
            ),
          );
        } else {
          spans.add(TextSpan(text: word));
        }
        last = match.end;
      }
      if (last < segment.length) {
        spans.add(TextSpan(text: segment.substring(last)));
      }
    }

    for (final range in mistakeRanges) {
      if (range.start > cursor) {
        addFillerAnnotated(transcript.substring(cursor, range.start));
      }
      spans.add(
        TextSpan(
          text: transcript.substring(range.start, range.end),
          style: const TextStyle(
            backgroundColor: Color(0xFFFFE4E6),
            color: Color(0xFF9F1239),
            decoration: TextDecoration.underline,
            fontWeight: FontWeight.w600,
          ),
        ),
      );
      cursor = range.end;
    }
    if (cursor < transcript.length) {
      addFillerAnnotated(transcript.substring(cursor));
    }
    return spans;
  }

  @override
  Widget build(BuildContext context) {
    final topicList = _topicsMap[_category] ?? _defaultTopics['interviews']!;
    final selectedDropdown = topicList.contains(_topicCtrl.text) ? _topicCtrl.text : topicList.first;
    final waveLevels = _recorder.waveformLevels;
    final scores = (_analysis?['scores'] as Map<String, dynamic>?) ?? {};
    final metrics = (_analysis?['speaking_metrics'] as Map<String, dynamic>?) ?? {};
    final analytics = (_analysis?['speech_analytics'] as Map<String, dynamic>?) ?? {};
    final pronunciation = (_analysis?['pronunciation'] as Map<String, dynamic>?) ?? {};
    final grammarErrors = ((_analysis?['grammar_errors'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
    final vocabSuggestions = ((_analysis?['vocabulary_suggestions'] as List<dynamic>?) ?? [])
        .map((e) => e.toString())
        .toList();
    final pronTips = ((_analysis?['pronunciation_tips'] as List<dynamic>?) ?? [])
        .map((e) => e.toString())
        .toList();
    final strengths = ((_analysis?['strengths'] as List<dynamic>?) ?? [])
        .map((e) => e.toString())
        .toList();
    final recommendations = ((_analysis?['recommendations'] as List<dynamic>?) ?? [])
        .map((e) => e.toString())
        .toList();
    final deltas = ((_beforeAfter?['metric_deltas'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();

    return Scaffold(
      appBar: AppBar(title: const Text('Live Voice Recording')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
        children: [
          // Header Card with Timer
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [AppColors.primaryNavy, AppColors.secondaryPurple],
              ),
              borderRadius: BorderRadius.circular(22),
            ),
            child: Row(
              children: [
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'REAL-TIME SPEECH STUDIO',
                        style: TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFFBAE6FD),
                          letterSpacing: 0.7,
                        ),
                      ),
                      SizedBox(height: 4),
                      Text(
                        'Record, Transcribe & Analyze',
                        style: TextStyle(
                          fontSize: 19,
                          fontWeight: FontWeight.bold,
                          color: Colors.white,
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Column(
                    children: [
                      Text(
                        _formatTimer(_recorder.durationSeconds),
                        style: const TextStyle(
                          fontSize: 19,
                          fontWeight: FontWeight.bold,
                          color: Colors.white,
                          fontFeatures: [FontFeature.tabularFigures()],
                        ),
                      ),
                      Text(
                        _recorder.isRecording
                            ? (_recorder.isPaused ? 'PAUSED' : 'LIVE')
                            : (_wavPath != null ? 'READY' : 'IDLE'),
                        style: const TextStyle(fontSize: 10, color: Color(0xFFBAE6FD)),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          // 1. Topic Selector
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    '1. Topic-Based Practice',
                    style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                  ),
                  const SizedBox(height: 10),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: _categoryLabels.entries.map((entry) {
                        return Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ChoiceChip(
                            label: Text(entry.value),
                            selected: _category == entry.key,
                            onSelected: _recorder.isRecording
                                ? null
                                : (_) {
                                    setState(() {
                                      _category = entry.key;
                                      final list = _topicsMap[entry.key] ?? [];
                                      if (list.isNotEmpty) _topicCtrl.text = list.first;
                                    });
                                  },
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: selectedDropdown,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Select Prompt'),
                    items: topicList
                        .map((t) => DropdownMenuItem(
                              value: t,
                              child: Text(t, maxLines: 1, overflow: TextOverflow.ellipsis),
                            ))
                        .toList(),
                    onChanged: _recorder.isRecording
                        ? null
                        : (v) {
                            if (v != null) setState(() => _topicCtrl.text = v);
                          },
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _topicCtrl,
                    enabled: !_recorder.isRecording,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Selected or Custom Topic',
                    ),
                  ),
                ],
              ),
            ),
          ),

          const SizedBox(height: 14),

          // 2. Live Waveform, Controls, Replay & Live STT
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    '2. Live Audio Waveform & Controls',
                    style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                  ),
                  const SizedBox(height: 12),

                  // Live Audio Waveform Box
                  Container(
                    height: 92,
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0F172A),
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: waveLevels.map((lvl) {
                        final barColor = (_recorder.isRecording && !_recorder.isPaused)
                            ? AppColors.accentSky
                            : (_recorder.isPaused
                                ? AppColors.warningAmber
                                : const Color(0xFF475569));
                        return AnimatedContainer(
                          duration: const Duration(milliseconds: 80),
                          width: 5,
                          height: (lvl * 60).clamp(6.0, 60.0),
                          decoration: BoxDecoration(
                            color: barColor,
                            borderRadius: BorderRadius.circular(4),
                          ),
                        );
                      }).toList(),
                    ),
                  ),

                  const SizedBox(height: 14),

                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      if (!_recorder.isRecording)
                        ElevatedButton.icon(
                          onPressed: _analyzing ? null : _startRecording,
                          icon: const Icon(Icons.mic),
                          label: const Text('Start Recording'),
                        )
                      else ...[
                        if (!_recorder.isPaused)
                          FilledButton.icon(
                            style: FilledButton.styleFrom(
                              backgroundColor: AppColors.warningAmber,
                            ),
                            onPressed: _pauseRecording,
                            icon: const Icon(Icons.pause),
                            label: const Text('Pause'),
                          )
                        else
                          FilledButton.icon(
                            style: FilledButton.styleFrom(
                              backgroundColor: AppColors.successGreen,
                            ),
                            onPressed: _resumeRecording,
                            icon: const Icon(Icons.play_arrow),
                            label: const Text('Resume'),
                          ),
                        ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.errorRose,
                          ),
                          onPressed: _stopRecording,
                          icon: const Icon(Icons.stop),
                          label: const Text('Stop Recording'),
                        ),
                      ],
                      if (!_recorder.isRecording && _wavPath != null)
                        OutlinedButton.icon(
                          onPressed: _toggleLocalPlay,
                          icon: Icon(_playingLocal ? Icons.stop : Icons.volume_up),
                          label: Text(_playingLocal ? 'Stop Replay' : 'Replay Audio'),
                        ),
                      if (!_recorder.isRecording &&
                          (_wavPath != null || _transcriptCtrl.text.isNotEmpty))
                        OutlinedButton.icon(
                          onPressed: _resetRecording,
                          icon: const Icon(Icons.refresh),
                          label: const Text('Reset'),
                        ),
                      if (!_recorder.isRecording && _wavPath != null)
                        TextButton.icon(
                          onPressed:
                              _transcribing ? null : () => _transcribeFullAudio(_wavPath!),
                          icon: const Icon(Icons.text_fields),
                          label: Text(_transcribing ? 'Transcribing...' : 'Re-Transcribe AI'),
                        ),
                    ],
                  ),

                  if (_error != null) ...[
                    const SizedBox(height: 12),
                    StatusBannerCard(
                      message: _error!,
                      color: AppColors.errorRose,
                      icon: Icons.error_outline,
                    ),
                  ],

                  const SizedBox(height: 14),
                  TextField(
                    controller: _transcriptCtrl,
                    readOnly: _recorder.isRecording,
                    maxLines: 4,
                    decoration: InputDecoration(
                      labelText: _recorder.isRecording
                          ? 'Real-Time Speech Transcript (streaming live...)'
                          : 'Speech Transcript',
                      hintText:
                          'Spoken words update in real time while recording and on Stop...',
                    ),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.secondaryPurple,
                    ),
                    onPressed: (_analyzing || _recorder.isRecording) ? null : _analyzeAndSave,
                    icon: _analyzing
                        ? const SizedBox(
                            height: 18,
                            width: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : const Icon(Icons.analytics_outlined),
                    label: Text(
                      _analyzing
                          ? 'Analyzing Speech & Saving...'
                          : 'Analyze Speech & Save Report',
                    ),
                  ),
                ],
              ),
            ),
          ),

          // 3. AI Performance Report
          if (_analysis != null) ...[
            const SizedBox(height: 16),
            if (scores.isNotEmpty) ...[
              GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 10,
                crossAxisSpacing: 10,
                childAspectRatio: 1.55,
                children: [
                  ScoreCardItem(
                      label: 'Overall Score', score: scores['overall'], color: AppColors.primaryNavy),
                  ScoreCardItem(
                      label: 'Grammar', score: scores['grammar'], color: AppColors.secondaryPurple),
                  ScoreCardItem(
                      label: 'Fluency', score: scores['fluency'], color: AppColors.accentSky),
                  ScoreCardItem(
                      label: 'Vocabulary', score: scores['vocabulary'], color: AppColors.successGreen),
                  ScoreCardItem(
                      label: 'Clarity', score: scores['clarity'], color: AppColors.primaryNavy),
                  ScoreCardItem(
                    label: 'Pronunciation',
                    score: pronunciation['accuracy_score'],
                    color: AppColors.warningAmber,
                  ),
                ],
              ),
              const SizedBox(height: 12),
            ],
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Speed: ${metrics['words_per_minute'] ?? 0} WPM • Fillers: ${metrics['filler_word_count'] ?? 0} • Conciseness: ${(analytics['conciseness_score'] as num? ?? 0).round()}%',
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5),
                    ),
                    const SizedBox(height: 6),
                    Text((metrics['pacing_feedback'] ?? '').toString(),
                        style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted)),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Transcript (Mistakes = Red, Fillers = Amber)',
                      style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14.5),
                    ),
                    const SizedBox(height: 8),
                    RichText(
                      text: TextSpan(
                        style: const TextStyle(
                          fontSize: 14,
                          color: AppColors.textDark,
                          height: 1.5,
                        ),
                        children: _buildHighlightedSpans(
                          (_analysis!['transcript'] ?? '').toString(),
                          ((metrics['filler_words_found'] as List<dynamic>?) ?? [])
                              .map((e) => e.toString())
                              .toList(),
                          grammarErrors,
                        ),
                      ),
                    ),
                    if (_analysis!['corrected_text'] != null) ...[
                      const SizedBox(height: 12),
                      const Text(
                        'AI Polished Version',
                        style: TextStyle(
                            fontWeight: FontWeight.bold,
                            fontSize: 13,
                            color: AppColors.successGreen),
                      ),
                      const SizedBox(height: 4),
                      Text(_analysis!['corrected_text'].toString()),
                    ],
                  ],
                ),
              ),
            ),
            if (grammarErrors.isNotEmpty) ...[
              const SizedBox(height: 12),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Identified Mistakes & Corrections (${grammarErrors.length})',
                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14.5),
                      ),
                      const SizedBox(height: 8),
                      ...grammarErrors.map((g) => Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  g['original'].toString(),
                                  style: const TextStyle(
                                    color: AppColors.errorRose,
                                    decoration: TextDecoration.lineThrough,
                                  ),
                                ),
                                Text(
                                  '→ ${g['correction']}',
                                  style: const TextStyle(
                                    color: AppColors.successGreen,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                Text(
                                  g['explanation'].toString(),
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: AppColors.textMuted,
                                  ),
                                ),
                              ],
                            ),
                          )),
                    ],
                  ),
                ),
              ),
            ],
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Performance Report & Recommendations',
                      style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14.5),
                    ),
                    if (_analysis!['performance_summary'] != null) ...[
                      const SizedBox(height: 6),
                      Text(_analysis!['performance_summary'].toString()),
                    ],
                    if (strengths.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      const Text('Strengths', style: TextStyle(fontWeight: FontWeight.bold)),
                      ...strengths.map((s) => Text('• $s')),
                    ],
                    if (vocabSuggestions.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      const Text('Vocabulary Suggestions',
                          style: TextStyle(fontWeight: FontWeight.bold)),
                      Text(vocabSuggestions.join(' • ')),
                    ],
                    if (pronTips.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      const Text('Pronunciation Guidance',
                          style: TextStyle(fontWeight: FontWeight.bold)),
                      ...pronTips.map((p) => Text('• $p')),
                    ],
                    if (recommendations.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      const Text('Improvement Suggestions',
                          style: TextStyle(fontWeight: FontWeight.bold)),
                      ...recommendations.map((r) => Text('• $r')),
                    ],
                  ],
                ),
              ),
            ),
          ],

          const SizedBox(height: 16),

          // 4. Before vs After Comparison
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Before vs After Comparison',
                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15.5),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    (_beforeAfter?['summary'] ??
                            'Analyze at least 2 live voice recordings to track Before vs After improvement.')
                        .toString(),
                    style: const TextStyle(fontSize: 13, color: AppColors.textMuted),
                  ),
                  if (_beforeAfter?['has_enough_sessions'] == true && deltas.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    SizedBox(
                      height: 180,
                      child: BarChart(
                        BarChartData(
                          borderData: FlBorderData(show: false),
                          titlesData: const FlTitlesData(
                            topTitles: AxisTitles(sideTitles: SideTitles(showTitles: false)),
                            rightTitles: AxisTitles(sideTitles: SideTitles(showTitles: false)),
                          ),
                          barGroups: List.generate(deltas.take(5).length, (i) {
                            final d = deltas[i];
                            return BarChartGroupData(
                              x: i,
                              barRods: [
                                BarChartRodData(
                                  toY: (d['previous_value'] as num).toDouble(),
                                  color: Colors.grey,
                                  width: 10,
                                ),
                                BarChartRodData(
                                  toY: (d['current_value'] as num).toDouble(),
                                  color: AppColors.secondaryPurple,
                                  width: 10,
                                ),
                              ],
                            );
                          }),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    ...deltas.map((d) {
                      final improved = d['improved'] == true;
                      return ListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        title: Text(d['metric'].toString()),
                        subtitle: Text('${d['previous_value']} → ${d['current_value']}'),
                        trailing: Text(
                          '${(d['delta'] as num) > 0 ? '+' : ''}${d['delta']}',
                          style: TextStyle(
                            fontWeight: FontWeight.bold,
                            color: improved ? AppColors.successGreen : AppColors.warningAmber,
                          ),
                        ),
                      );
                    }),
                  ],
                ],
              ),
            ),
          ),

          const SizedBox(height: 16),

          // 5. Saved Recording History
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Saved Live Recordings (${_history.length})',
                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15.5),
                  ),
                  const SizedBox(height: 8),
                  if (_loadingHistory)
                    const Center(child: CircularProgressIndicator())
                  else if (_history.isEmpty)
                    const Text(
                      'No saved live recordings yet.',
                      style: TextStyle(color: AppColors.textMuted),
                    )
                  else
                    ..._history.map((item) {
                      final sid = (item['sessionId'] ?? '').toString();
                      final scoresMap = (item['scores'] as Map<String, dynamic>?) ?? {};
                      final audioUrl = item['audioUrl']?.toString();
                      final storagePath = item['audioStoragePath']?.toString();
                      return Card(
                        margin: const EdgeInsets.only(bottom: 10),
                        child: Padding(
                          padding: const EdgeInsets.all(12),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      (item['title'] ?? item['question'] ?? 'Recording').toString(),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(fontWeight: FontWeight.w600),
                                    ),
                                  ),
                                  if (scoresMap['overall'] != null)
                                    Padding(
                                      padding: const EdgeInsets.only(left: 8),
                                      child: Text(
                                        '${(scoresMap['overall'] as num).round()}%',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.bold,
                                          color: AppColors.primaryNavy,
                                        ),
                                      ),
                                    ),
                                  IconButton(
                                    icon: const Icon(Icons.delete_outline,
                                        color: AppColors.errorRose, size: 20),
                                    onPressed: () => _deleteSaved(sid, storagePath),
                                  ),
                                ],
                              ),
                              Text(
                                (item['transcribedText'] ?? '').toString(),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                              ),
                              if (audioUrl != null && audioUrl.isNotEmpty) ...[
                                const SizedBox(height: 6),
                                TextButton.icon(
                                  onPressed: () => _toggleHistoryPlay(sid, audioUrl),
                                  icon: Icon(
                                    _playingHistoryId == sid ? Icons.stop : Icons.play_arrow,
                                    size: 18,
                                  ),
                                  label: Text(
                                    _playingHistoryId == sid ? 'Stop Audio' : 'Replay Saved Audio',
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      );
                    }),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class ScoreCardItem extends StatelessWidget {
  final String label;
  final dynamic score;
  final Color color;

  const ScoreCardItem({
    super.key,
    required this.label,
    required this.score,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return ScoreMetricCard(
      label: label,
      score: (score as num?)?.toDouble(),
      accentColor: color,
    );
  }
}
