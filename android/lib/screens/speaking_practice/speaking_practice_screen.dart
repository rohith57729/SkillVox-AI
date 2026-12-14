import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_constants.dart';
import '../../core/theme/app_theme.dart';
import '../../models/app_models.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

class SpeakingPracticeScreen extends StatefulWidget {
  const SpeakingPracticeScreen({super.key});

  @override
  State<SpeakingPracticeScreen> createState() => _SpeakingPracticeScreenState();
}

class _SpeakingPracticeScreenState extends State<SpeakingPracticeScreen> {
  final AudioRecorderService _recorder = AudioRecorderService();
  final TextEditingController _transcriptCtrl = TextEditingController();

  int _promptIndex = 0;
  bool _isRecording = false;
  double _durationSeconds = 0;
  String? _recordedFilePath;
  bool _busy = false;
  String? _error;
  String? _setupNotice;

  SpeakingMetricsModel? _metrics;
  CommunicationScoresModel? _scores;
  String? _correctedText;
  List<String> _recommendations = [];

  @override
  void dispose() {
    _recorder.dispose();
    _transcriptCtrl.dispose();
    super.dispose();
  }

  Future<void> _toggleRecord() async {
    setState(() {
      _error = null;
      _setupNotice = null;
    });

    try {
      if (!_isRecording) {
        await _recorder.startRecording(
          onTick: (sec) {
            if (mounted) setState(() => _durationSeconds = sec);
          },
        );
        setState(() {
          _isRecording = true;
          _recordedFilePath = null;
        });
      } else {
        final path = await _recorder.stopRecording();
        setState(() {
          _isRecording = false;
          _durationSeconds = _recorder.durationSeconds;
          _recordedFilePath = path;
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
    if (_recordedFilePath == null) return;
    setState(() {
      _busy = true;
      _error = null;
      _setupNotice = null;
    });
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      final res = await api.transcribeAudio(
        filePath: _recordedFilePath!,
        durationSeconds: _durationSeconds,
      );
      if (res['configured'] != true || res['setup_message'] != null) {
        setState(() => _setupNotice =
            (res['setup_message'] ?? 'Speech-to-Text service not configured.') as String);
      } else {
        final transcript = (res['transcript'] ?? '').toString().trim();
        if (transcript.isEmpty) {
          setState(() => _setupNotice = 'No speech was detected in the recording. Please try again.');
        } else {
          _transcriptCtrl.text = transcript;
        }
      }
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _analyze() async {
    final text = _transcriptCtrl.text.trim();
    if (text.isEmpty) {
      setState(
          () => _error = 'Transcribe your audio or enter your response first.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _setupNotice = null;
    });

    try {
      final auth = context.read<AppAuthProvider>();
      String? storagePath;
      if (auth.user != null && _recordedFilePath != null) {
        try {
          storagePath = await auth.firebaseService.uploadAudioFile(
            uid: auth.user!.uid,
            filePath: _recordedFilePath!,
            folder: 'communication',
          );
        } catch (_) {
          // Optional if Storage rules are pending
        }
      }

      final res = await auth.aiApiService.analyzeCommunication(
        question: AppConstants.speakingPrompts[_promptIndex],
        transcript: text,
        durationSeconds: _durationSeconds,
        audioStoragePath: storagePath,
      );

      setState(() {
        _metrics = SpeakingMetricsModel.fromJson(
          Map<String, dynamic>.from(res['speaking_metrics'] as Map),
        );
        _scores = res['scores'] != null
            ? CommunicationScoresModel.fromJson(
                Map<String, dynamic>.from(res['scores'] as Map))
            : null;
        _correctedText = res['corrected_text'] as String?;
        _recommendations = ((res['recommendations'] as List<dynamic>?) ?? [])
            .map((e) => e.toString())
            .toList();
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
    final prompt = AppConstants.speakingPrompts[_promptIndex];

    return Scaffold(
      appBar: AppBar(title: const Text('AI Communication Practice')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'SPEAKING PROMPT',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: AppColors.secondaryPurple,
                        ),
                      ),
                      TextButton.icon(
                        onPressed: () {
                          setState(() {
                            _promptIndex = (_promptIndex + 1) %
                                AppConstants.speakingPrompts.length;
                            _scores = null;
                            _metrics = null;
                          });
                        },
                        icon: const Icon(Icons.refresh, size: 16),
                        label: const Text('Next'),
                      ),
                    ],
                  ),
                  Text(prompt,
                      style: const TextStyle(
                          fontSize: 16, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 16),
                  Wrap(
                    spacing: 10,
                    runSpacing: 10,
                    children: [
                      ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: _isRecording
                              ? AppColors.errorRose
                              : AppColors.primaryNavy,
                        ),
                        onPressed: _busy ? null : _toggleRecord,
                        icon: Icon(_isRecording ? Icons.stop : Icons.mic),
                        label: Text(
                          _isRecording
                              ? 'Stop (${_durationSeconds.toStringAsFixed(1)}s)'
                              : 'Record Voice',
                        ),
                      ),
                      if (_recordedFilePath != null && !_isRecording)
                        FilledButton.tonalIcon(
                          onPressed: _busy ? null : _transcribe,
                          icon: const Icon(Icons.text_fields),
                          label: const Text('Speech to Text'),
                        ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: _transcriptCtrl,
                    maxLines: 4,
                    decoration: const InputDecoration(
                      labelText: 'Transcript',
                      hintText: 'Transcribed speech appears here...',
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: _busy ? null : _analyze,
                      child: _busy
                          ? const SizedBox(
                              height: 18,
                              width: 18,
                              child: CircularProgressIndicator(
                                  strokeWidth: 2, color: Colors.white),
                            )
                          : const Text('Analyze Response'),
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
          if (_metrics != null) ...[
            const SizedBox(height: 14),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Speaking Metrics',
                        style: TextStyle(fontWeight: FontWeight.bold)),
                    const SizedBox(height: 8),
                    Text(
                      'Duration: ${_metrics!.durationSeconds}s • Pace: ${_metrics!.wordsPerMinute} WPM • Fillers: ${_metrics!.fillerWordCount}',
                    ),
                    const SizedBox(height: 4),
                    Text(_metrics!.pacingFeedback,
                        style: const TextStyle(color: AppColors.textMuted)),
                  ],
                ),
              ),
            ),
          ],
          if (_scores != null) ...[
            const SizedBox(height: 10),
            ScoreMetricCard(label: 'Overall Score', score: _scores!.overall),
            ScoreMetricCard(
                label: 'Grammar',
                score: _scores!.grammar,
                accentColor: AppColors.accentSky),
            ScoreMetricCard(
                label: 'Fluency',
                score: _scores!.fluency,
                accentColor: AppColors.secondaryPurple),
            ScoreMetricCard(
                label: 'Vocabulary',
                score: _scores!.vocabulary,
                accentColor: AppColors.successGreen),
          ],
          if (_correctedText != null) ...[
            const SizedBox(height: 10),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Improved Version',
                        style: TextStyle(fontWeight: FontWeight.bold)),
                    const SizedBox(height: 6),
                    Text(_correctedText!),
                    if (_recommendations.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      const Text('Recommendations',
                          style: TextStyle(fontWeight: FontWeight.bold)),
                      ..._recommendations.map((tip) => Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text('• $tip'),
                          )),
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
