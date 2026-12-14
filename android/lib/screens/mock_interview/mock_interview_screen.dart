import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_constants.dart';
import '../../core/theme/app_theme.dart';
import '../../models/app_models.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

class MockInterviewScreen extends StatefulWidget {
  const MockInterviewScreen({super.key});

  @override
  State<MockInterviewScreen> createState() => _MockInterviewScreenState();
}

class _MockInterviewScreenState extends State<MockInterviewScreen> {
  final AudioRecorderService _recorder = AudioRecorderService();
  final TextEditingController _answerCtrl = TextEditingController();

  String _category = 'all';
  List<Map<String, String>> _questions =
      AppConstants.fallbackInterviewQuestions;
  int _selectedIdx = 0;

  bool _isRecording = false;
  double _duration = 0;
  String? _recordedPath;
  bool _busy = false;
  String? _error;
  String? _setupNotice;

  CommunicationScoresModel? _scores;
  List<String> _strengths = [];
  List<String> _improvements = [];
  String? _sampleAnswer;

  @override
  void initState() {
    super.initState();
    _loadQuestions();
  }

  @override
  void dispose() {
    _recorder.dispose();
    _answerCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadQuestions() async {
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      final remote = await api.fetchInterviewQuestions(category: _category);
      if (remote.isNotEmpty && mounted) {
        setState(() {
          _questions = remote
              .map((q) => q.map((k, v) => MapEntry(k, v.toString())))
              .toList();
          _selectedIdx = 0;
        });
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _questions = _category == 'all'
            ? AppConstants.fallbackInterviewQuestions
            : AppConstants.fallbackInterviewQuestions
                .where((q) => q['category'] == _category)
                .toList();
        _selectedIdx = 0;
      });
    }
  }

  Future<void> _toggleRecord() async {
    setState(() => _error = null);
    try {
      if (!_isRecording) {
        await _recorder.startRecording(
          onTick: (sec) {
            if (mounted) setState(() => _duration = sec);
          },
        );
        setState(() {
          _isRecording = true;
          _recordedPath = null;
        });
      } else {
        final path = await _recorder.stopRecording();
        setState(() {
          _isRecording = false;
          _duration = _recorder.durationSeconds;
          _recordedPath = path;
        });
        if (path != null && mounted) {
          await _transcribe();
        }
      }
    } catch (err) {
      setState(() {
        _isRecording = false;
        _error = err.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  Future<void> _transcribe() async {
    if (_recordedPath == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      final res = await api.transcribeAudio(
        filePath: _recordedPath!,
        durationSeconds: _duration,
      );
      if (res['configured'] != true || res['setup_message'] != null) {
        setState(() => _setupNotice =
            (res['setup_message'] ?? 'Speech-to-Text service not configured.') as String);
      } else {
        final transcript = (res['transcript'] ?? '').toString().trim();
        if (transcript.isEmpty) {
          setState(() => _setupNotice = 'No speech was detected in the recording. Please try again.');
        } else {
          _answerCtrl.text = transcript;
        }
      }
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _evaluate() async {
    final text = _answerCtrl.text.trim();
    if (text.isEmpty || _questions.isEmpty) {
      setState(() => _error = 'Record or enter your interview answer first.');
      return;
    }

    final current = _questions[_selectedIdx];
    setState(() {
      _busy = true;
      _error = null;
      _setupNotice = null;
    });

    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      final res = await api.evaluateInterview(
        category: current['category'] ?? 'general',
        question: current['question'] ?? '',
        answerTranscript: text,
        durationSeconds: _duration,
      );

      setState(() {
        _scores = res['scores'] != null
            ? CommunicationScoresModel.fromJson(
                Map<String, dynamic>.from(res['scores'] as Map))
            : null;
        _strengths = ((res['strengths'] as List<dynamic>?) ?? [])
            .map((e) => e.toString())
            .toList();
        _improvements = ((res['improvements'] as List<dynamic>?) ?? [])
            .map((e) => e.toString())
            .toList();
        _sampleAnswer = res['sample_better_answer'] as String?;
        if (res['ai_configured'] != true) {
          _setupNotice = res['setup_message'] as String?;
        }
      });
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final current = _questions.isNotEmpty ? _questions[_selectedIdx] : null;

    return Scaffold(
      appBar: AppBar(title: const Text('Interview Preparation')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: ['all', 'technical', 'hr', 'general'].map((cat) {
                final selected = _category == cat;
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(cat == 'hr' ? 'HR' : cat.toUpperCase()),
                    selected: selected,
                    onSelected: (_) {
                      setState(() {
                        _category = cat;
                        _scores = null;
                      });
                      _loadQuestions();
                    },
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 12),
          if (current != null)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${(current['category'] ?? 'general').toUpperCase()} • ${current['focus_area'] ?? ''}',
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: AppColors.secondaryPurple,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        TextButton(
                          onPressed: () {
                            setState(() {
                              _selectedIdx =
                                  (_selectedIdx + 1) % _questions.length;
                              _scores = null;
                            });
                          },
                          child: const Text('Next Q'),
                        ),
                      ],
                    ),
                    Text(
                      current['question'] ?? '',
                      style: const TextStyle(
                          fontSize: 16, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 14),
                    Wrap(
                      spacing: 10,
                      children: [
                        ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: _isRecording
                                ? AppColors.errorRose
                                : AppColors.primaryNavy,
                          ),
                          onPressed: _busy ? null : _toggleRecord,
                          icon: Icon(_isRecording ? Icons.stop : Icons.mic),
                          label: Text(_isRecording
                              ? 'Stop (${_duration.toStringAsFixed(1)}s)'
                              : 'Record'),
                        ),
                        if (_recordedPath != null && !_isRecording)
                          FilledButton.tonal(
                            onPressed: _busy ? null : _transcribe,
                            child: const Text('Transcribe'),
                          ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: _answerCtrl,
                      maxLines: 5,
                      decoration: const InputDecoration(
                        labelText: 'Your Interview Answer',
                        hintText:
                            'Structure with Situation, Task, Action, Result...',
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: _busy ? null : _evaluate,
                        child: _busy
                            ? const SizedBox(
                                height: 18,
                                width: 18,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Text('Evaluate Mock Interview'),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          if (_error != null) ...[
            const SizedBox(height: 12),
            StatusBannerCard(
                message: _error!,
                color: AppColors.errorRose,
                icon: Icons.error_outline),
          ],
          if (_setupNotice != null) ...[
            const SizedBox(height: 12),
            StatusBannerCard(message: _setupNotice!),
          ],
          if (_scores != null) ...[
            const SizedBox(height: 14),
            ScoreMetricCard(
                label: 'Interview Overall', score: _scores!.overall),
            ScoreMetricCard(
              label: 'Relevance',
              score: _scores!.relevance,
              accentColor: AppColors.secondaryPurple,
            ),
            ScoreMetricCard(
              label: 'Clarity',
              score: _scores!.clarity,
              accentColor: AppColors.accentSky,
            ),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (_strengths.isNotEmpty) ...[
                      const Text('Strengths',
                          style: TextStyle(fontWeight: FontWeight.bold)),
                      ..._strengths.map((s) => Text('• $s')),
                      const SizedBox(height: 10),
                    ],
                    if (_improvements.isNotEmpty) ...[
                      const Text('Improvements',
                          style: TextStyle(fontWeight: FontWeight.bold)),
                      ..._improvements.map((i) => Text('• $i')),
                      const SizedBox(height: 10),
                    ],
                    if (_sampleAnswer != null) ...[
                      const Text('Sample Better Answer',
                          style: TextStyle(fontWeight: FontWeight.bold)),
                      const SizedBox(height: 4),
                      Text(_sampleAnswer!),
                    ],
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
