import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

class ResumeInterviewScreen extends StatefulWidget {
  final String initialFocus;
  const ResumeInterviewScreen({super.key, this.initialFocus = 'resume'});

  @override
  State<ResumeInterviewScreen> createState() => _ResumeInterviewScreenState();
}

class _ResumeInterviewScreenState extends State<ResumeInterviewScreen> {
  final AudioRecorderService _recorder = AudioRecorderService();
  final TextEditingController _jdCtrl = TextEditingController();
  final TextEditingController _answerCtrl = TextEditingController();

  String? _resumePath;
  String? _resumeName;
  bool _busy = false;
  bool _isRecording = false;
  double _duration = 0;
  String? _recordedPath;
  String? _error;

  List<Map<String, dynamic>> _questions = [];
  List<String> _skills = [];
  int _qIdx = 0;
  final Map<int, Map<String, dynamic>> _answers = {};
  Map<String, dynamic>? _evaluation;

  @override
  void dispose() {
    _recorder.dispose();
    _jdCtrl.dispose();
    _answerCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickResume() async {
    final picked = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: ['pdf', 'docx'],
    );
    if (picked != null && picked.path != null) {
      setState(() {
        _resumePath = picked.path;
        _resumeName = picked.name;
        _error = null;
      });
    }
  }

  Future<void> _prepare() async {
    if (_resumePath == null) {
      setState(() => _error = 'Please choose a PDF or DOCX resume.');
      return;
    }
    if (_jdCtrl.text.trim().length < 15) {
      setState(() => _error = 'Please enter the target job description.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _evaluation = null;
    });
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      final res = await api.prepareResumeInterview(
        filePath: _resumePath!,
        jobDescription: _jdCtrl.text.trim(),
      );
      if (res['ai_configured'] != true) {
        setState(() => _error = res['setup_message']?.toString());
        return;
      }
      final profile = (res['candidate_profile'] as Map<String, dynamic>?) ?? {};
      setState(() {
        _skills = ((profile['skills'] as List<dynamic>?) ?? [])
            .map((e) => e.toString())
            .toList();
        _questions = ((res['questions'] as List<dynamic>?) ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
        _qIdx = 0;
        _answers.clear();
        _answerCtrl.clear();
      });
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _toggleRecord() async {
    setState(() => _error = null);
    try {
      if (!_isRecording) {
        await _recorder.startRecording(onTick: (s) {
          if (mounted) setState(() => _duration = s);
        });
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

  Future<void> _transcribe() async {
    if (_recordedPath == null) return;
    setState(() => _busy = true);
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      final res = await api.transcribeAudio(
          filePath: _recordedPath!, durationSeconds: _duration);
      if (res['configured'] == true) {
        _answerCtrl.text = (res['transcript'] ?? '').toString();
        _saveCurrentAnswer();
      } else {
        setState(() => _error = res['setup_message']?.toString());
      }
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _saveCurrentAnswer() {
    if (_questions.isEmpty) return;
    _answers[_qIdx] = {
      'question': _questions[_qIdx]['question'],
      'answer_transcript': _answerCtrl.text.trim(),
      'duration_seconds': _duration,
      'expected_points': _questions[_qIdx]['expected_points'] ?? [],
    };
  }

  Future<void> _evaluateAll() async {
    _saveCurrentAnswer();
    final payloadAnswers = _answers.values
        .where((a) => (a['answer_transcript'] as String).isNotEmpty)
        .toList();
    if (payloadAnswers.isEmpty) {
      setState(() => _error = 'Answer at least one generated question first.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      final res = await api.evaluateResumeInterview(
        jobDescription: _jdCtrl.text.trim(),
        resumeSkills: _skills,
        answers: payloadAnswers,
      );
      setState(() => _evaluation = res);
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final currentQ = _questions.isNotEmpty ? _questions[_qIdx] : null;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Resume & Job Description Interview Simulator'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  OutlinedButton.icon(
                    onPressed: _pickResume,
                    icon: const Icon(Icons.upload_file),
                    label: Text(_resumeName ?? 'Select PDF / DOCX Resume'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _jdCtrl,
                    maxLines: 4,
                    decoration: const InputDecoration(
                      labelText: 'Job Description',
                      hintText: 'Paste target role & requirements...',
                    ),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton(
                    onPressed: _busy ? null : _prepare,
                    child: _busy
                        ? const SizedBox(
                            height: 18,
                            width: 18,
                            child: CircularProgressIndicator(
                                strokeWidth: 2, color: Colors.white),
                          )
                        : const Text('Parse Resume & Generate Questions'),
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
          if (currentQ != null) ...[
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'Question ${_qIdx + 1}/${_questions.length}',
                          style: const TextStyle(
                            fontWeight: FontWeight.bold,
                            color: AppColors.secondaryPurple,
                          ),
                        ),
                        TextButton(
                          onPressed: () {
                            _saveCurrentAnswer();
                            setState(() {
                              _qIdx = (_qIdx + 1) % _questions.length;
                              _answerCtrl.text =
                                  (_answers[_qIdx]?['answer_transcript'] ?? '')
                                      .toString();
                            });
                          },
                          child: const Text('Next Q'),
                        ),
                      ],
                    ),
                    Text(
                      currentQ['question'].toString(),
                      style: const TextStyle(
                          fontSize: 16, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 8,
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
                    const SizedBox(height: 12),
                    TextField(
                      controller: _answerCtrl,
                      maxLines: 4,
                      onChanged: (_) => _saveCurrentAnswer(),
                      decoration:
                          const InputDecoration(labelText: 'Your Answer'),
                    ),
                    const SizedBox(height: 12),
                    ElevatedButton(
                      onPressed: _busy ? null : _evaluateAll,
                      child: const Text('Evaluate Interview'),
                    ),
                  ],
                ),
              ),
            ),
          ],
          if (_evaluation != null) ...[
            const SizedBox(height: 12),
            ScoreMetricCard(
              label: 'Resume Interview Score',
              score: (_evaluation!['overall_score'] as num?)?.toDouble(),
            ),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child:
                    Text((_evaluation!['overall_feedback'] ?? '').toString()),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
