import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../config/app_navigation.dart';
import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

class RecordingsAnalyticsScreen extends StatefulWidget {
  final String initialSection;
  const RecordingsAnalyticsScreen(
      {super.key, this.initialSection = 'recordings'});

  @override
  State<RecordingsAnalyticsScreen> createState() =>
      _RecordingsAnalyticsScreenState();
}

class _RecordingsAnalyticsScreenState extends State<RecordingsAnalyticsScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  final TextEditingController _transcriptCtrl = TextEditingController();
  final TextEditingController _durationCtrl = TextEditingController(text: '30');
  final AudioRecorderService _recorder = AudioRecorderService();

  late final String _section = widget.initialSection;
  String _filterType = 'all';
  List<Map<String, dynamic>> _recordings = [];
  Map<String, dynamic>? _learningPath;
  Map<String, dynamic>? _analytics;
  bool _loading = true;
  bool _analyzing = false;
  bool _uploading = false;
  bool _recording = false;
  double _recSeconds = 0;
  String? _recordedPath;
  String? _uploadTranscript;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  @override
  void dispose() {
    _recorder.dispose();
    _searchCtrl.dispose();
    _transcriptCtrl.dispose();
    _durationCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      if (_section == 'recordings') {
        final recs = await api.fetchRecordings(
          search: _searchCtrl.text.trim(),
          sessionType: _filterType,
        );
        if (mounted) setState(() => _recordings = recs);
      } else if (_section == 'learning_path' || _section == 'coach') {
        final path = await api.fetchLearningPath();
        if (mounted) setState(() => _learningPath = path);
      }
    } catch (err) {
      if (mounted)
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _uploadAudio() async {
    final picked = await FilePicker.pickFile(type: FileType.media);
    if (picked == null || picked.path == null || !mounted) return;
    setState(() {
      _uploading = true;
      _error = null;
      _uploadTranscript = null;
    });
    try {
      final res =
          await context.read<AppAuthProvider>().aiApiService.transcribeAudio(
                filePath: picked.path!,
                durationSeconds: 0,
              );
      if (!mounted) return;
      if (res['configured'] == true &&
          (res['transcript'] ?? '').toString().isNotEmpty) {
        setState(() => _uploadTranscript = res['transcript'].toString());
      } else {
        setState(() => _error =
            (res['setup_message'] ?? 'Transcription not configured.')
                .toString());
      }
    } catch (err) {
      if (mounted)
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<void> _rename(String id, String currentTitle) async {
    final ctrl = TextEditingController(text: currentTitle);
    final next = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Rename Recording'),
        content: TextField(controller: ctrl, autofocus: true),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(ctrl.text.trim()),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    ctrl.dispose();
    if (next == null || next.isEmpty || !mounted) return;
    try {
      await context
          .read<AppAuthProvider>()
          .aiApiService
          .renameRecording(id, next);
      await _loadAll();
    } catch (err) {
      if (mounted)
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    }
  }

  Future<void> _delete(String id) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Recording'),
        content: const Text('Delete this recording record permanently?'),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Cancel')),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Delete',
                style: TextStyle(color: AppColors.errorRose)),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await context.read<AppAuthProvider>().aiApiService.deleteRecording(id);
      await _loadAll();
    } catch (err) {
      if (mounted)
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    }
  }

  Future<void> _toggleRecord() async {
    try {
      if (!_recording) {
        await _recorder.startRecording(onTick: (s) {
          if (mounted) setState(() => _recSeconds = s);
        });
        setState(() {
          _recording = true;
          _recordedPath = null;
        });
      } else {
        final path = await _recorder.stopRecording();
        setState(() {
          _recording = false;
          _recordedPath = path;
          if (_recSeconds > 0) {
            _durationCtrl.text = _recSeconds.round().clamp(1, 3600).toString();
          }
        });
      }
    } catch (err) {
      setState(() {
        _recording = false;
        _error = err.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  Future<void> _transcribeRecorded() async {
    if (_recordedPath == null) return;
    setState(() {
      _analyzing = true;
      _error = null;
    });
    try {
      final res =
          await context.read<AppAuthProvider>().aiApiService.transcribeAudio(
                filePath: _recordedPath!,
                durationSeconds: _recSeconds,
              );
      if (!mounted) return;
      if (res['configured'] == true &&
          (res['transcript'] ?? '').toString().isNotEmpty) {
        setState(() => _transcriptCtrl.text = res['transcript'].toString());
      } else {
        setState(() => _error =
            (res['setup_message'] ?? 'Transcription unavailable.').toString());
      }
    } catch (err) {
      if (mounted)
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _analyzing = false);
    }
  }

  Future<void> _analyzeTranscript() async {
    if (_transcriptCtrl.text.trim().isEmpty) return;
    setState(() {
      _analyzing = true;
      _error = null;
    });
    try {
      final duration = double.tryParse(_durationCtrl.text.trim()) ?? 30;
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .fetchSpeechAnalytics(
            transcript: _transcriptCtrl.text.trim(),
            durationSeconds: _recSeconds > 0 ? _recSeconds : duration,
          );
      setState(() => _analytics = res);
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _analyzing = false);
    }
  }

  void _openModuleRoute(String route) {
    openSkillvoxRoute(context, route);
  }

  String get _screenTitle {
    switch (_section) {
      case 'learning_path':
      case 'coach':
        return 'AI Communication Coach & Personalized Learning Path';
      case 'analytics':
        return 'Communication & Speech Analytics';
      default:
        return 'Recording Library';
    }
  }

  @override
  Widget build(BuildContext context) {
    final lessons = ((_learningPath?['lessons'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
    final detectedIssues =
        ((_analytics?['detected_issues'] as List<dynamic>?) ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();

    return Scaffold(
      appBar: AppBar(title: Text(_screenTitle)),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (_error != null) ...[
                  StatusBannerCard(
                    message: _error!,
                    color: AppColors.errorRose,
                    icon: Icons.error_outline,
                  ),
                  const SizedBox(height: 12),
                ],
                if (_section == 'learning_path' || _section == 'coach') ...[
                  const Text(
                    'Adaptive lesson roadmap, weekly summary, and next-step recommendation tailored to your SkillVox progress.',
                    style: TextStyle(fontSize: 13, color: AppColors.textMuted),
                  ),
                  const SizedBox(height: 12),
                  if (_learningPath != null) ...[
                    if (_learningPath!['setup_message'] != null) ...[
                      StatusBannerCard(
                          message: _learningPath!['setup_message'].toString()),
                      const SizedBox(height: 12),
                    ],
                    Container(
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [
                            AppColors.primaryNavy,
                            AppColors.secondaryPurple
                          ],
                        ),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'ADAPTIVE LEVEL: ${(_learningPath!['current_level'] ?? 'beginner').toString().toUpperCase()}',
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: Color(0xFFBAE6FD),
                            ),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Weekly Coach Summary',
                            style: TextStyle(
                              fontSize: 19,
                              fontWeight: FontWeight.bold,
                              color: Colors.white,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            (_learningPath!['weekly_summary'] ?? '').toString(),
                            style: const TextStyle(
                                fontSize: 13, color: Color(0xFFE0F2FE)),
                          ),
                          if (_learningPath!['recommended_next_title'] !=
                              null) ...[
                            const SizedBox(height: 12),
                            ElevatedButton.icon(
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.accentSky,
                                foregroundColor: AppColors.primaryNavy,
                              ),
                              onPressed: () => _openModuleRoute(
                                (_learningPath!['recommended_next_route'] ?? '')
                                    .toString(),
                              ),
                              icon: const Icon(Icons.arrow_forward, size: 16),
                              label: Text(
                                'Recommended Next: ${_learningPath!['recommended_next_title']}',
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                    ...lessons.map(
                      (lesson) => Card(
                        margin: const EdgeInsets.only(bottom: 10),
                        child: ListTile(
                          title: Text((lesson['title'] ?? '').toString(),
                              style:
                                  const TextStyle(fontWeight: FontWeight.w600)),
                          subtitle: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const SizedBox(height: 2),
                              Text(
                                (lesson['difficulty'] ?? '')
                                    .toString()
                                    .toUpperCase(),
                                style: const TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.bold,
                                  color: AppColors.secondaryPurple,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text((lesson['reason'] ?? '').toString()),
                            ],
                          ),
                          trailing: const Icon(Icons.chevron_right),
                          onTap: () => _openModuleRoute(
                              (lesson['module_route'] ?? '').toString()),
                        ),
                      ),
                    ),
                  ],
                ],
                if (_section == 'analytics') ...[
                  const Text(
                    'Deep analysis of WPM, filler words, hedging language, repeated words, sentence length, pause risk, conciseness, and approximate issue timestamps.',
                    style: TextStyle(fontSize: 13, color: AppColors.textMuted),
                  ),
                  const SizedBox(height: 12),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: ElevatedButton.icon(
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: _recording
                                        ? AppColors.errorRose
                                        : AppColors.primaryNavy,
                                  ),
                                  onPressed: _toggleRecord,
                                  icon:
                                      Icon(_recording ? Icons.stop : Icons.mic),
                                  label: Text(_recording
                                      ? 'Stop (${_recSeconds.toStringAsFixed(1)}s)'
                                      : 'Record Speech'),
                                ),
                              ),
                              if (_recordedPath != null && !_recording) ...[
                                const SizedBox(width: 8),
                                ElevatedButton(
                                  onPressed:
                                      _analyzing ? null : _transcribeRecorded,
                                  child: const Text('Transcribe'),
                                ),
                              ],
                            ],
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _durationCtrl,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(
                                labelText: 'Duration (s)'),
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _transcriptCtrl,
                            maxLines: 4,
                            decoration: const InputDecoration(
                              labelText:
                                  'Paste or record a speech transcript to analyze...',
                            ),
                          ),
                          const SizedBox(height: 10),
                          ElevatedButton(
                            onPressed: _analyzing ? null : _analyzeTranscript,
                            child: Text(_analyzing
                                ? 'Analyzing...'
                                : 'Run Speech Analytics'),
                          ),
                        ],
                      ),
                    ),
                  ),
                  if (_analytics != null) ...[
                    const SizedBox(height: 12),
                    GridView.count(
                      crossAxisCount: 2,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      mainAxisSpacing: 8,
                      crossAxisSpacing: 8,
                      childAspectRatio: 1.55,
                      children: [
                        ScoreMetricCard(
                          label: 'Conciseness',
                          score: (_analytics!['conciseness_score'] as num?)
                              ?.toDouble(),
                          accentColor: AppColors.secondaryPurple,
                        ),
                        ScoreMetricCard(
                          label: 'Clarity Estimate',
                          score: (_analytics!['clarity_estimate'] as num?)
                              ?.toDouble(),
                          accentColor: AppColors.accentSky,
                        ),
                        ScoreMetricCard(
                          label: 'Speaking Pace (WPM)',
                          score: (_analytics!['words_per_minute'] as num?)
                              ?.toDouble(),
                          accentColor: AppColors.primaryNavy,
                        ),
                        Card(
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Text('Fillers & Hedging',
                                    style: TextStyle(
                                        fontSize: 12,
                                        color: AppColors.textMuted)),
                                Text(
                                  '${_analytics!['filler_word_count'] ?? 0} / ${_analytics!['hedging_count'] ?? 0}',
                                  style: const TextStyle(
                                      fontSize: 22,
                                      fontWeight: FontWeight.bold),
                                ),
                                Text(
                                  'Avg sentence: ${_analytics!['avg_sentence_length'] ?? 0} words',
                                  style: const TextStyle(
                                      fontSize: 11, color: AppColors.textMuted),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Detected Issues & Approx. Timestamps',
                              style: TextStyle(
                                  fontSize: 15.5, fontWeight: FontWeight.bold),
                            ),
                            const SizedBox(height: 8),
                            if (detectedIssues.isEmpty)
                              const Text(
                                'Clean delivery — no fillers, hedging, or repetitions detected.',
                                style: TextStyle(color: AppColors.textMuted),
                              )
                            else
                              ...detectedIssues.map((issue) {
                                final ts = issue['approx_timestamp_seconds'];
                                final pos = issue['word_position'];
                                return ListTile(
                                  dense: true,
                                  contentPadding: EdgeInsets.zero,
                                  title: Text(
                                    '${(issue['type'] ?? '').toString().toUpperCase()}: "${issue['phrase'] ?? ''}"',
                                  ),
                                  trailing: Text(
                                    ts != null ? '~${ts}s' : 'word #$pos',
                                    style: const TextStyle(
                                        fontSize: 12,
                                        color: AppColors.textMuted),
                                  ),
                                );
                              }),
                          ],
                        ),
                      ),
                    ),
                  ],
                ],
                if (_section == 'recordings') ...[
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Expanded(
                        child: Text(
                          'Search, filter, rename, delete, or upload audio/video files for transcription.',
                          style: TextStyle(
                              fontSize: 12.5, color: AppColors.textMuted),
                        ),
                      ),
                      const SizedBox(width: 8),
                      ElevatedButton.icon(
                        onPressed: _uploading ? null : _uploadAudio,
                        icon: const Icon(Icons.upload, size: 16),
                        label:
                            Text(_uploading ? 'Uploading...' : 'Upload Audio'),
                      ),
                    ],
                  ),
                  if (_uploadTranscript != null) ...[
                    const SizedBox(height: 10),
                    StatusBannerCard(
                      message:
                          'Uploaded Recording Transcript: $_uploadTranscript',
                      color: AppColors.successGreen,
                      icon: Icons.check_circle_outline,
                    ),
                  ],
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _searchCtrl,
                          decoration: const InputDecoration(
                            hintText:
                                'Search by title, prompt, or transcript...',
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      IconButton.filled(
                          onPressed: _loadAll, icon: const Icon(Icons.search)),
                    ],
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: _filterType,
                    decoration:
                        const InputDecoration(labelText: 'Session Type'),
                    items: const [
                      DropdownMenuItem(value: 'all', child: Text('All Types')),
                      DropdownMenuItem(
                          value: 'communication',
                          child: Text('Speaking & Presentations')),
                      DropdownMenuItem(
                          value: 'grammar', child: Text('Grammar')),
                      DropdownMenuItem(
                          value: 'pronunciation', child: Text('Pronunciation')),
                    ],
                    onChanged: (v) {
                      setState(() => _filterType = v ?? 'all');
                      _loadAll();
                    },
                  ),
                  const SizedBox(height: 12),
                  if (_recordings.isEmpty)
                    const Card(
                      child: Padding(
                        padding: EdgeInsets.all(20),
                        child: Text(
                          'No matching recordings found.',
                          style: TextStyle(color: AppColors.textMuted),
                        ),
                      ),
                    )
                  else
                    ..._recordings.map((r) {
                      final sid = (r['sessionId'] ?? '').toString();
                      final title =
                          (r['title'] ?? r['question'] ?? 'Session').toString();
                      return Card(
                        margin: const EdgeInsets.only(bottom: 8),
                        child: ListTile(
                          title: Text(title,
                              maxLines: 1, overflow: TextOverflow.ellipsis),
                          subtitle: Text(
                            (r['transcribedText'] ?? '').toString(),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              IconButton(
                                icon: const Icon(Icons.edit_outlined),
                                onPressed: () => _rename(sid, title),
                              ),
                              IconButton(
                                icon: const Icon(Icons.delete_outline,
                                    color: AppColors.errorRose),
                                onPressed: () => _delete(sid),
                              ),
                            ],
                          ),
                        ),
                      );
                    }),
                ],
              ],
            ),
    );
  }
}
