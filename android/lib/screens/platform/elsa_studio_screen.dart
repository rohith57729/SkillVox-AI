import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

class ElsaStudioScreen extends StatefulWidget {
  final String initialMode;
  const ElsaStudioScreen({super.key, this.initialMode = 'intonation'});

  @override
  State<ElsaStudioScreen> createState() => _ElsaStudioScreenState();
}

class _ElsaStudioScreenState extends State<ElsaStudioScreen> {
  final AudioRecorderService _recorder = AudioRecorderService();
  final TextEditingController _phraseCtrl = TextEditingController(
    text: 'I really appreciate the opportunity to lead this project.',
  );
  final TextEditingController _spokenCtrl = TextEditingController();

  late String _mode = widget.initialMode;
  bool _isRecording = false;
  double _duration = 0;
  bool _busy = false;
  String? _error;
  String? _recordedPath;
  Map<String, dynamic>? _analysis;
  Map<String, dynamic>? _shadowEval;

  @override
  void dispose() {
    _recorder.dispose();
    _phraseCtrl.dispose();
    _spokenCtrl.dispose();
    super.dispose();
  }

  Future<void> _analyzeIntonation() async {
    if (_phraseCtrl.text.trim().isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .analyzeElsaPhonetics(
            text: _phraseCtrl.text.trim(),
            accent: 'en-US',
          );
      setState(() => _analysis = res);
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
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
          _recordedPath = path;
        });
        if (path != null && mounted) {
          setState(() => _busy = true);
          try {
            final stt = await context
                .read<AppAuthProvider>()
                .aiApiService
                .transcribeAudio(filePath: path, durationSeconds: _duration);
            final text = (stt['transcript'] ?? '').toString();
            if (text.isNotEmpty) _spokenCtrl.text = text;
          } finally {
            if (mounted) setState(() => _busy = false);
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

  Future<void> _evaluateShadowing() async {
    if (_recordedPath == null && _spokenCtrl.text.trim().isEmpty) {
      setState(() => _error = 'Record or enter what you repeated first.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      final res = _recordedPath != null
          ? await api.assessPronunciation(
              filePath: _recordedPath!,
              expectedText: _phraseCtrl.text.trim(),
            )
          : await api.analyzeElsaPhonetics(
              text: _phraseCtrl.text.trim(),
              accent: 'en-US',
              spokenTranscript: _spokenCtrl.text.trim(),
            );
      setState(() => _shadowEval = res);
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isShadowing = _mode == 'shadowing';
    return Scaffold(
      appBar: AppBar(
        title: Text(
          isShadowing ? 'Shadowing Practice' : 'Word Stress & Intonation',
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(
                  value: 'intonation', label: Text('Word Stress & Intonation')),
              ButtonSegment(
                  value: 'shadowing', label: Text('Shadowing Practice')),
            ],
            selected: {_mode},
            onSelectionChanged: (sel) => setState(() => _mode = sel.first),
          ),
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    controller: _phraseCtrl,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Practice Sentence',
                    ),
                  ),
                  const SizedBox(height: 12),
                  if (!isShadowing)
                    ElevatedButton(
                      onPressed: _busy ? null : _analyzeIntonation,
                      child: Text(
                        _busy
                            ? 'Analyzing...'
                            : 'Analyze Word Stress & Intonation',
                      ),
                    )
                  else ...[
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: _isRecording
                            ? AppColors.errorRose
                            : AppColors.primaryNavy,
                      ),
                      onPressed: _toggleRecord,
                      icon: Icon(_isRecording ? Icons.stop : Icons.mic),
                      label: Text(
                        _isRecording
                            ? 'Stop (${_duration.toStringAsFixed(1)}s)'
                            : 'Record Shadowing Attempt',
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _spokenCtrl,
                      maxLines: 2,
                      decoration: const InputDecoration(
                        labelText: 'Your Spoken Attempt',
                      ),
                    ),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: _busy ? null : _evaluateShadowing,
                      child: const Text('Compare Rhythm & Speed'),
                    ),
                  ],
                ],
              ),
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: 10),
            StatusBannerCard(
              message: _error!,
              color: AppColors.errorRose,
              icon: Icons.error_outline,
            ),
          ],
          if (!isShadowing && _analysis != null) ...[
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Intonation & Rhythm',
                      style: const TextStyle(
                          fontWeight: FontWeight.bold, fontSize: 15),
                    ),
                    const SizedBox(height: 6),
                    Text((_analysis!['intonation_pattern'] ?? '').toString()),
                    const SizedBox(height: 8),
                    Text(
                      'Syllable Breakdown: ${((_analysis!['syllable_breakdown'] as List?) ?? []).join(" • ")}',
                      style: const TextStyle(color: AppColors.textMuted),
                    ),
                  ],
                ),
              ),
            ),
          ],
          if (isShadowing && _shadowEval != null) ...[
            const SizedBox(height: 12),
            if (_shadowEval!['word_match_ratio'] != null)
              ScoreMetricCard(
                label: 'Word Match Score',
                score: (_shadowEval!['word_match_ratio'] as num).toDouble(),
                accentColor: AppColors.secondaryPurple,
              ),
            if (_shadowEval!['word_comparison_note'] != null)
              StatusBannerCard(
                  message: _shadowEval!['word_comparison_note'].toString())
            else if (_shadowEval!['detail'] != null)
              StatusBannerCard(message: _shadowEval!['detail'].toString()),
            if (_shadowEval!['feedback'] is List)
              ...(_shadowEval!['feedback'] as List).map((f) => Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text('• $f'),
                  )),
          ],
        ],
      ),
    );
  }
}
