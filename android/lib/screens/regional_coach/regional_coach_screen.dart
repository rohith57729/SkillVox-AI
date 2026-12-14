import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

class RegionalCoachScreen extends StatefulWidget {
  const RegionalCoachScreen({super.key});

  @override
  State<RegionalCoachScreen> createState() => _RegionalCoachScreenState();
}

class _RegionalCoachScreenState extends State<RegionalCoachScreen> {
  final AudioRecorderService _recorder = AudioRecorderService();
  final TextEditingController _sourceCtrl = TextEditingController();
  final TextEditingController _spokenCtrl = TextEditingController();

  static const _languages = [
    'Hindi',
    'Telugu',
    'Tamil',
    'Kannada',
    'Malayalam',
    'Marathi',
    'Bengali',
    'Gujarati',
  ];

  String _language = 'Hindi';
  bool _busy = false;
  bool _isRecording = false;
  double _duration = 0;
  String? _recordedPath;
  String? _error;
  Map<String, dynamic>? _translated;
  Map<String, dynamic>? _practiceEval;

  @override
  void dispose() {
    _recorder.dispose();
    _sourceCtrl.dispose();
    _spokenCtrl.dispose();
    super.dispose();
  }

  Future<void> _translate() async {
    if (_sourceCtrl.text.trim().isEmpty) {
      setState(() => _error = 'Enter a sentence in $_language first.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _practiceEval = null;
    });
    try {
      final res =
          await context.read<AppAuthProvider>().aiApiService.translateRegional(
                sourceLanguage: _language,
                sourceText: _sourceCtrl.text.trim(),
              );
      setState(() => _translated = res);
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
          _duration = _recorder.durationSeconds;
          _recordedPath = path;
        });
        if (path != null && mounted) {
          final stt = await context
              .read<AppAuthProvider>()
              .aiApiService
              .transcribeAudio(filePath: path, durationSeconds: _duration);
          if (stt['configured'] == true) {
            _spokenCtrl.text = (stt['transcript'] ?? '').toString();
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

  Future<void> _evaluateSpeech() async {
    final target = (_translated?['natural_english'] ?? '').toString();
    if (target.isEmpty || _spokenCtrl.text.trim().isEmpty) {
      setState(() =>
          _error = 'Translate first, then record/enter your spoken English.');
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
          .evaluateRegionalSpeech(
            sourceLanguage: _language,
            sourceText: _sourceCtrl.text.trim(),
            targetEnglish: target,
            spokenTranscript: _spokenCtrl.text.trim(),
            durationSeconds: _duration,
          );
      setState(() => _practiceEval = res);
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
          title:
              const Text('Regional Language-to-English Communication Coach')),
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
                    initialValue: _language,
                    decoration:
                        const InputDecoration(labelText: 'Source Language'),
                    items: _languages
                        .map((l) => DropdownMenuItem(value: l, child: Text(l)))
                        .toList(),
                    onChanged: (v) {
                      if (v != null) setState(() => _language = v);
                    },
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _sourceCtrl,
                    maxLines: 3,
                    decoration: InputDecoration(
                      labelText: 'Sentence in $_language',
                      hintText: 'Type in native script or English letters...',
                    ),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton(
                    onPressed: _busy ? null : _translate,
                    child: Text(_busy
                        ? 'Converting...'
                        : 'Convert to Professional English'),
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
          if (_translated != null &&
              _translated!['natural_english'] != null) ...[
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text('Natural English',
                        style: TextStyle(fontWeight: FontWeight.bold)),
                    const SizedBox(height: 6),
                    Text(
                      _translated!['natural_english'].toString(),
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                        color: AppColors.primaryNavy,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                        'Structure: ${_translated!['structure_explanation'] ?? ""}'),
                    const SizedBox(height: 6),
                    Text(
                        'Pronunciation: ${_translated!['pronunciation_guide'] ?? ""}'),
                    const Divider(height: 24),
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: _isRecording
                            ? AppColors.errorRose
                            : AppColors.secondaryPurple,
                      ),
                      onPressed: _toggleRecord,
                      icon: Icon(_isRecording ? Icons.stop : Icons.mic),
                      label: Text(_isRecording
                          ? 'Stop (${_duration.toStringAsFixed(1)}s)'
                          : 'Record Spoken Practice'),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: _spokenCtrl,
                      maxLines: 2,
                      decoration:
                          const InputDecoration(labelText: 'Spoken Transcript'),
                    ),
                    const SizedBox(height: 10),
                    ElevatedButton(
                      onPressed: _busy ? null : _evaluateSpeech,
                      child: const Text('Evaluate Spoken English'),
                    ),
                  ],
                ),
              ),
            ),
          ],
          if (_practiceEval != null) ...[
            const SizedBox(height: 12),
            ScoreMetricCard(
              label: 'Meaning Preserved',
              score: (_practiceEval!['meaning_preserved_score'] as num?)
                  ?.toDouble(),
              accentColor: AppColors.successGreen,
            ),
            ScoreMetricCard(
              label: 'Spoken Clarity',
              score: (_practiceEval!['clarity_score'] as num?)?.toDouble(),
              accentColor: AppColors.secondaryPurple,
            ),
          ],
        ],
      ),
    );
  }
}
