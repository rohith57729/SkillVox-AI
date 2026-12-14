import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

class PresentationCoachScreen extends StatefulWidget {
  final String initialType;
  const PresentationCoachScreen({super.key, this.initialType = 'public_speaking'});

  @override
  State<PresentationCoachScreen> createState() =>
      _PresentationCoachScreenState();
}

class _PresentationCoachScreenState extends State<PresentationCoachScreen> {
  final AudioRecorderService _recorder = AudioRecorderService();
  final TextEditingController _titleCtrl =
      TextEditingController(text: 'Final-Year Project Pitch');
  final TextEditingController _transcriptCtrl = TextEditingController();

  late String _presType = widget.initialType;
  Timer? _prepTimer;
  int _prepRemaining = 0;
  bool _isRecording = false;
  double _duration = 0;
  double _targetSec = 120;
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _result;

  @override
  void dispose() {
    _prepTimer?.cancel();
    _recorder.dispose();
    _titleCtrl.dispose();
    _transcriptCtrl.dispose();
    super.dispose();
  }

  void _startPrepTimer() {
    _prepTimer?.cancel();
    setState(() => _prepRemaining = 30);
    _prepTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) {
        t.cancel();
        return;
      }
      if (_prepRemaining <= 1) {
        t.cancel();
        setState(() => _prepRemaining = 0);
      } else {
        setState(() => _prepRemaining--);
      }
    });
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
          if (stt['configured'] == true &&
              (stt['transcript'] ?? '').toString().isNotEmpty) {
            _transcriptCtrl.text = stt['transcript'].toString();
          } else if (stt['setup_message'] != null) {
            setState(() => _error = stt['setup_message'].toString());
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

  Future<void> _evaluate() async {
    if (_transcriptCtrl.text.trim().isEmpty) {
      setState(() => _error = 'Record or enter your presentation transcript.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .evaluatePresentation(
            title: _titleCtrl.text.trim(),
            transcript: _transcriptCtrl.text.trim(),
            durationSeconds: _duration > 0 ? _duration : 30,
            targetDurationSeconds: _targetSec,
            presentationType: _presType,
          );
      setState(() => _result = res);
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final questions = ((_result?['audience_questions'] as List<dynamic>?) ?? [])
        .map((e) => e.toString())
        .toList();
    final strengths = ((_result?['strengths'] as List<dynamic>?) ?? [])
        .map((e) => e.toString())
        .toList();
    final recommendations =
        ((_result?['recommendations'] as List<dynamic>?) ?? [])
            .map((e) => e.toString())
            .toList();
    final scores = (_result?['scores'] as Map<String, dynamic>?) ?? {};
    final analytics =
        (_result?['speech_analytics'] as Map<String, dynamic>?) ?? {};

    return Scaffold(
      appBar: AppBar(
        title: Text(
          _presType == 'pitch'
              ? 'Presentation & Pitch'
              : 'Public Speaking Coach',
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(value: 'public_speaking', label: Text('Public Speaking')),
              ButtonSegment(value: 'pitch', label: Text('Pitch')),
              ButtonSegment(value: 'classroom', label: Text('Classroom')),
            ],
            selected: {_presType},
            onSelectionChanged: (s) => setState(() => _presType = s.first),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    controller: _titleCtrl,
                    decoration:
                        const InputDecoration(labelText: 'Speech / Pitch Title'),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('Target Duration: ${_targetSec.round()}s'),
                      TextButton.icon(
                        onPressed: _startPrepTimer,
                        icon: const Icon(Icons.timer_outlined, size: 18),
                        label: Text(
                          _prepRemaining > 0
                              ? 'Prep: ${_prepRemaining}s'
                              : '30s Prep Timer',
                        ),
                      ),
                    ],
                  ),
                  Slider(
                    value: _targetSec,
                    min: 30,
                    max: 300,
                    divisions: 9,
                    onChanged: (v) => setState(() => _targetSec = v),
                  ),
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: _isRecording
                          ? AppColors.errorRose
                          : AppColors.primaryNavy,
                    ),
                    onPressed: _toggleRecord,
                    icon: Icon(_isRecording ? Icons.stop : Icons.mic),
                    label: Text(_isRecording
                        ? 'Stop (${_duration.toStringAsFixed(1)}s)'
                        : 'Record Speech'),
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
                    child: Text(_busy
                        ? 'Evaluating...'
                        : 'Evaluate & Generate Audience Q&A'),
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
              icon: Icons.error_outline,
            ),
          ],
          if (scores.isNotEmpty) ...[
            const SizedBox(height: 12),
            ScoreMetricCard(
              label: 'Presentation Overall',
              score: (scores['overall'] as num?)?.toDouble(),
            ),
            if (analytics.isNotEmpty) ...[
              const SizedBox(height: 8),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Text(
                    'Pace: ${analytics['words_per_minute'] ?? 0} WPM • Fillers: ${analytics['filler_word_count'] ?? 0} • Conciseness: ${(analytics['conciseness_score'] as num? ?? 0).round()}%',
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                ),
              ),
            ],
            if (strengths.isNotEmpty || recommendations.isNotEmpty) ...[
              const SizedBox(height: 8),
              LabReportCard(
                report: {
                  'summary': (_result?['summary'] ?? '').toString(),
                  'strengths': strengths,
                  'improvements': recommendations,
                },
                title: 'Delivery Summary',
              ),
            ],
            if (questions.isNotEmpty) ...[
              const SizedBox(height: 8),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('AI Audience Q&A Questions',
                          style: TextStyle(fontWeight: FontWeight.bold)),
                      const SizedBox(height: 6),
                      ...questions.map((q) => Padding(
                            padding: const EdgeInsets.only(bottom: 4),
                            child: Text('• $q'),
                          )),
                    ],
                  ),
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }
}
