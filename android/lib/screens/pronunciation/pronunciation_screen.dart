import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_constants.dart';
import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

class PronunciationScreen extends StatefulWidget {
  const PronunciationScreen({super.key});

  @override
  State<PronunciationScreen> createState() => _PronunciationScreenState();
}

class _PronunciationScreenState extends State<PronunciationScreen> {
  final AudioRecorderService _recorder = AudioRecorderService();
  final TextEditingController _textCtrl = TextEditingController(
      text: AppConstants.pronunciationDrills.first['text']);

  int _selectedDrill = 0;
  bool _isRecording = false;
  double _duration = 0;
  String? _recordedPath;
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _result;

  @override
  void dispose() {
    _recorder.dispose();
    _textCtrl.dispose();
    super.dispose();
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
      }
    } catch (err) {
      setState(() {
        _isRecording = false;
        _error = err.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  Future<void> _assess() async {
    if (_recordedPath == null) {
      setState(() => _error = 'Record your pronunciation first.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      final res = await api.assessPronunciation(
        filePath: _recordedPath!,
        expectedText: _textCtrl.text.trim(),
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
    return Scaffold(
      appBar: AppBar(title: const Text('Pronunciation Practice')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children:
                  List.generate(AppConstants.pronunciationDrills.length, (i) {
                final drill = AppConstants.pronunciationDrills[i];
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text('${drill['level']} #${i + 1}'),
                    selected: _selectedDrill == i,
                    onSelected: (_) {
                      setState(() {
                        _selectedDrill = i;
                        _textCtrl.text = drill['text'] ?? '';
                        _result = null;
                      });
                    },
                  ),
                );
              }),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    controller: _textCtrl,
                    maxLines: 3,
                    decoration:
                        const InputDecoration(labelText: 'Expected Text'),
                  ),
                  const SizedBox(height: 14),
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
                        : 'Record Pronunciation'),
                  ),
                  if (_recordedPath != null && !_isRecording) ...[
                    const SizedBox(height: 10),
                    FilledButton(
                      onPressed: _busy ? null : _assess,
                      child: _busy
                          ? const SizedBox(
                              height: 18,
                              width: 18,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Text('Assess Pronunciation'),
                    ),
                  ],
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
          if (_result != null) ...[
            const SizedBox(height: 12),
            ScoreMetricCard(
              label: 'Word Match Ratio',
              score: (_result!['word_match_ratio'] as num?)?.toDouble(),
            ),
            ScoreMetricCard(
              label: 'Phoneme Accuracy',
              score: (_result!['accuracy_score'] as num?)?.toDouble(),
              accentColor: AppColors.successGreen,
            ),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                        'Recognized: ${_result!['recognized_text'] ?? "Unavailable"}'),
                    const SizedBox(height: 6),
                    ...((_result!['feedback'] as List<dynamic>?) ?? [])
                        .map((f) => Text('• $f')),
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
