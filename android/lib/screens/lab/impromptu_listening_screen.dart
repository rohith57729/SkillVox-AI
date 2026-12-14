import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

class ImpromptuChallengeScreen extends StatefulWidget {
  const ImpromptuChallengeScreen({super.key});

  @override
  State<ImpromptuChallengeScreen> createState() =>
      _ImpromptuChallengeScreenState();
}

class _ImpromptuChallengeScreenState extends State<ImpromptuChallengeScreen> {
  final AudioRecorderService _recorder = AudioRecorderService();
  final TextEditingController _transcriptCtrl = TextEditingController();

  String _topic = 'Why clear communication matters as much as technical skill.';
  String _phase = 'idle'; // idle | prep | speaking | review
  int _countdown = 10;
  Timer? _timer;
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _report;

  @override
  void initState() {
    super.initState();
    _loadTopic();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _recorder.dispose();
    _transcriptCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadTopic() async {
    try {
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .fetchImpromptuTopic();
      if (mounted) setState(() => _topic = (res['topic'] ?? _topic).toString());
    } catch (_) {}
  }

  void _startChallenge() {
    _timer?.cancel();
    setState(() {
      _phase = 'prep';
      _countdown = 10;
      _report = null;
      _error = null;
    });
    _timer = Timer.periodic(const Duration(seconds: 1), (t) async {
      if (!mounted) return;
      if (_countdown > 1) {
        setState(() => _countdown--);
      } else if (_phase == 'prep') {
        setState(() {
          _phase = 'speaking';
          _countdown = 60;
        });
        try {
          await _recorder.startRecording(onTick: (_) {});
        } catch (err) {
          t.cancel();
          setState(() {
            _phase = 'idle';
            _error = err.toString().replaceFirst('Exception: ', '');
          });
        }
      } else if (_phase == 'speaking') {
        t.cancel();
        await _stopAndTranscribe();
      }
    });
  }

  Future<void> _stopAndTranscribe() async {
    _timer?.cancel();
    final path = await _recorder.stopRecording();
    setState(() {
      _phase = 'review';
      _busy = true;
    });
    if (path != null && mounted) {
      try {
        final stt =
            await context.read<AppAuthProvider>().aiApiService.transcribeAudio(
                  filePath: path,
                  durationSeconds: _recorder.durationSeconds,
                );
        if (stt['configured'] == true) {
          _transcriptCtrl.text = (stt['transcript'] ?? '').toString();
        }
      } catch (err) {
        _error = err.toString().replaceFirst('Exception: ', '');
      }
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _evaluate() async {
    if (_transcriptCtrl.text.trim().isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .evaluateImpromptu60s(
            topic: _topic,
            transcript: _transcriptCtrl.text.trim(),
            durationSeconds:
                _recorder.durationSeconds > 0 ? _recorder.durationSeconds : 30,
          );
      setState(() => _report = res);
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar:
          AppBar(title: const Text('60-Second Impromptu Speaking Challenge')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(_topic,
                      style: const TextStyle(
                          fontSize: 16, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 12),
                  if (_phase == 'idle' || _phase == 'review')
                    ElevatedButton.icon(
                      onPressed: _startChallenge,
                      icon: const Icon(Icons.timer),
                      label: const Text('Start 10s Prep + 60s Speaking'),
                    )
                  else if (_phase == 'prep')
                    StatusBannerCard(
                        message:
                            'Prepare your points: ${_countdown}s remaining...')
                  else
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.errorRose),
                      onPressed: _stopAndTranscribe,
                      icon: const Icon(Icons.stop),
                      label: Text('Speaking ($_countdown s left) - Stop'),
                    ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _transcriptCtrl,
                    maxLines: 4,
                    decoration:
                        const InputDecoration(labelText: 'Speech Transcript'),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton(
                    onPressed: _busy ? null : _evaluate,
                    child: const Text('Evaluate Impromptu Speech'),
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
          if (_report != null) ...[
            const SizedBox(height: 12),
            LabReportCard(report: _report!, title: 'Impromptu Overall'),
          ],
        ],
      ),
    );
  }
}

class ActiveListeningScreen extends StatefulWidget {
  const ActiveListeningScreen({super.key});

  @override
  State<ActiveListeningScreen> createState() => _ActiveListeningScreenState();
}

class _ActiveListeningScreenState extends State<ActiveListeningScreen> {
  final AudioRecorderService _recorder = AudioRecorderService();
  final TextEditingController _answerCtrl = TextEditingController();
  String _difficulty = 'beginner';
  Map<String, dynamic>? _exercise;
  final Map<int, int> _mcqSelections = {};
  bool _showPassage = false;
  bool _isRecording = false;
  double _duration = 0;
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _report;

  @override
  void dispose() {
    _recorder.dispose();
    _answerCtrl.dispose();
    super.dispose();
  }

  Future<void> _toggleRecord() async {
    try {
      if (!_isRecording) {
        await _recorder.startRecording(onTick: (s) {
          if (mounted) setState(() => _duration = s);
        });
        setState(() => _isRecording = true);
      } else {
        final path = await _recorder.stopRecording();
        setState(() {
          _isRecording = false;
          _duration = _recorder.durationSeconds;
        });
        if (path != null && mounted) {
          final stt = await context
              .read<AppAuthProvider>()
              .aiApiService
              .transcribeAudio(filePath: path, durationSeconds: _duration);
          if (stt['configured'] == true) {
            _answerCtrl.text = (stt['transcript'] ?? '').toString();
          }
        }
      }
    } catch (err) {
      setState(() {
        _isRecording = false;
        _error = err.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  Future<void> _generate() async {
    setState(() {
      _busy = true;
      _error = null;
      _report = null;
      _mcqSelections.clear();
    });
    try {
      final res =
          await context.read<AppAuthProvider>().aiApiService.generateListening(
                difficulty: _difficulty,
                context: 'workplace scenario',
              );
      setState(() => _exercise = res);
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _evaluate() async {
    if (_exercise == null || _answerCtrl.text.trim().isEmpty) return;
    final mcqs = ((_exercise!['mcqs'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
    final answers = List.generate(
      mcqs.length,
      (i) => {
        'selected_index': _mcqSelections[i] ?? -1,
        'correct_index': mcqs[i]['correct_index'] ?? 0
      },
    );
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .evaluateListening(
            difficulty: _difficulty,
            passage: (_exercise!['passage'] ?? '').toString(),
            mcqAnswers: answers,
            spokenQuestion: (_exercise!['spoken_question'] ?? '').toString(),
            spokenUserAnswer: _answerCtrl.text.trim(),
          );
      setState(() => _report = res);
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final mcqs = ((_exercise?['mcqs'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();

    return Scaffold(
      appBar: AppBar(title: const Text('Active Listening Trainer')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  DropdownButtonFormField<String>(
                    initialValue: _difficulty,
                    decoration: const InputDecoration(labelText: 'Difficulty'),
                    items: const [
                      DropdownMenuItem(
                          value: 'beginner', child: Text('Beginner')),
                      DropdownMenuItem(
                          value: 'intermediate', child: Text('Intermediate')),
                      DropdownMenuItem(
                          value: 'advanced', child: Text('Advanced')),
                    ],
                    onChanged: (v) =>
                        setState(() => _difficulty = v ?? 'beginner'),
                  ),
                  const SizedBox(height: 10),
                  ElevatedButton(
                    onPressed: _busy ? null : _generate,
                    child: const Text('Generate Listening Exercise'),
                  ),
                ],
              ),
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: 10),
            StatusBannerCard(
                message: _error!,
                color: AppColors.errorRose,
                icon: Icons.error_outline),
          ],
          if (_exercise != null && _exercise!['passage'] != null) ...[
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    TextButton(
                      onPressed: () =>
                          setState(() => _showPassage = !_showPassage),
                      child: Text(_showPassage
                          ? 'Hide Passage'
                          : 'Read / Review Passage'),
                    ),
                    if (_showPassage)
                      Text((_exercise!['passage'] ?? '').toString()),
                    ...List.generate(mcqs.length, (i) {
                      final q = mcqs[i];
                      final opts = ((q['options'] as List<dynamic>?) ?? [])
                          .map((e) => e.toString())
                          .toList();
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const SizedBox(height: 10),
                          Text('${i + 1}. ${q['question']}',
                              style:
                                  const TextStyle(fontWeight: FontWeight.bold)),
                          ...List.generate(
                            opts.length,
                            (oIdx) => RadioListTile<int>(
                              value: oIdx,
                              groupValue: _mcqSelections[i],
                              title: Text(opts[oIdx]),
                              onChanged: (v) =>
                                  setState(() => _mcqSelections[i] = v ?? oIdx),
                            ),
                          ),
                        ],
                      );
                    }),
                    const SizedBox(height: 10),
                    Text((_exercise!['spoken_question'] ?? '').toString(),
                        style: const TextStyle(fontWeight: FontWeight.bold)),
                    const SizedBox(height: 8),
                    OutlinedButton.icon(
                      onPressed: _toggleRecord,
                      icon: Icon(_isRecording ? Icons.stop : Icons.mic),
                      label: Text(_isRecording
                          ? 'Stop (${_duration.toStringAsFixed(1)}s)'
                          : 'Record Spoken Answer'),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: _answerCtrl,
                      maxLines: 3,
                      decoration:
                          const InputDecoration(labelText: 'Your Answer'),
                    ),
                    const SizedBox(height: 10),
                    ElevatedButton(
                      onPressed: _busy ? null : _evaluate,
                      child: const Text('Submit Listening Answers'),
                    ),
                  ],
                ),
              ),
            ),
          ],
          if (_report != null) ...[
            const SizedBox(height: 10),
            LabReportCard(report: _report!, title: 'Listening Score'),
          ],
        ],
      ),
    );
  }
}
