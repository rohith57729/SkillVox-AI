import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

class DailyChallengesScreen extends StatefulWidget {
  const DailyChallengesScreen({super.key});

  @override
  State<DailyChallengesScreen> createState() => _DailyChallengesScreenState();
}

class _DailyChallengesScreenState extends State<DailyChallengesScreen> {
  final TextEditingController _respCtrl = TextEditingController();
  final AudioRecorderService _recorder = AudioRecorderService();

  Map<String, dynamic>? _data;
  int _selectedIdx = 0;
  bool _loading = true;
  bool _submitting = false;
  bool _recording = false;
  double _recSeconds = 0;
  String? _recordedPath;
  String? _error;
  String? _feedbackMsg;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _recorder.dispose();
    _respCtrl.dispose();
    super.dispose();
  }

  Future<void> _load({bool refresh = false}) async {
    setState(() {
      _loading = true;
      _error = null;
      if (refresh) _feedbackMsg = null;
    });
    try {
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .fetchDailyChallenges(refresh: refresh);
      if (mounted) {
        final list = ((res['challenges'] as List<dynamic>?) ?? []);
        var nextIdx = _selectedIdx;
        if (refresh || nextIdx >= list.length) {
          nextIdx = 0;
        }
        setState(() {
          _data = res;
          _selectedIdx = nextIdx;
        });
      }
    } catch (err) {
      if (mounted) {
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggleRecord() async {
    setState(() => _error = null);
    try {
      if (!_recording) {
        await _recorder.startRecording(onTick: (sec) {
          if (mounted) setState(() => _recSeconds = sec);
        });
        setState(() {
          _recording = true;
          _recordedPath = null;
        });
      } else {
        final path = await _recorder.stopRecording();
        setState(() {
          _recording = false;
          _recSeconds = _recorder.durationSeconds;
          _recordedPath = path;
        });
        if (path != null) {
          await _transcribe(path);
        }
      }
    } catch (err) {
      setState(() {
        _recording = false;
        _error = err.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  Future<void> _transcribe(String path) async {
    setState(() => _submitting = true);
    try {
      final res = await context.read<AppAuthProvider>().aiApiService.transcribeAudio(
            filePath: path,
            durationSeconds: _recSeconds,
          );
      if (!mounted) return;
      if (res['configured'] == true && (res['transcript'] ?? '').toString().isNotEmpty) {
        setState(() => _respCtrl.text = res['transcript'].toString());
      } else if (res['setup_message'] != null) {
        setState(() => _error = res['setup_message'].toString());
      }
    } catch (err) {
      if (mounted) setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _submit() async {
    final challenges = ((_data?['challenges'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
    if (challenges.isEmpty || _respCtrl.text.trim().isEmpty) {
      setState(() => _error = 'Enter or record your challenge response first.');
      return;
    }
    final current = challenges[_selectedIdx];
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final res = await context.read<AppAuthProvider>().aiApiService.completeDailyChallenge(
            challengeId: current['id'].toString(),
            challengeType: current['type'].toString(),
            prompt: current['prompt'].toString(),
            responseText: _respCtrl.text.trim(),
            durationSeconds: _recSeconds,
          );
      _respCtrl.clear();
      _recordedPath = null;
      _recSeconds = 0;

      // Move automatically to next uncompleted challenge when available
      final nextUncompleted = challenges.indexWhere(
        (c) => c['id'].toString() != current['id'].toString() && c['completed'] != true,
      );
      setState(() {
        _feedbackMsg =
            'Completed! Streak: ${res['streak_days']} days • Score: ${res['score'] ?? "Recorded"}% • ${res['feedback']}';
        if (nextUncompleted >= 0) {
          _selectedIdx = nextUncompleted;
        }
      });
      await _load();
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final challenges = ((_data?['challenges'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
    final active = challenges.isNotEmpty
        ? challenges[_selectedIdx.clamp(0, challenges.length - 1)]
        : null;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Adaptive Daily Challenges'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            tooltip: 'New Questions',
            onPressed: _loading || _submitting ? null : () => _load(refresh: true),
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (_data != null)
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(
                              '🔥 ${_data!['streak_days'] ?? 0} Day Streak',
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                  fontWeight: FontWeight.bold, fontSize: 16),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Chip(
                            label: Text(
                              '${(_data!['difficulty'] ?? 'beginner').toString().toUpperCase()} • ${_data!['total_completed'] ?? 0} Done',
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                const SizedBox(height: 10),
                if (challenges.isNotEmpty) ...[
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: List.generate(challenges.length, (i) {
                        final ch = challenges[i];
                        return Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ChoiceChip(
                            label: Text(
                              '${i + 1}. ${ch['type'].toString().toUpperCase()}${ch['completed'] == true ? " ✓" : ""}',
                            ),
                            selected: _selectedIdx == i,
                            onSelected: (_) => setState(() {
                              _selectedIdx = i;
                              _feedbackMsg = null;
                              _error = null;
                            }),
                          ),
                        );
                      }),
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                if (active != null)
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
                                'Question ${_selectedIdx + 1} of ${challenges.length} • ${active['type'].toString().toUpperCase()}',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.bold,
                                  color: AppColors.secondaryPurple,
                                ),
                              ),
                              TextButton.icon(
                                onPressed: _loading || _submitting
                                    ? null
                                    : () => _load(refresh: true),
                                icon: const Icon(Icons.refresh, size: 15),
                                label: const Text('New Set', style: TextStyle(fontSize: 12)),
                              ),
                            ],
                          ),
                          Text(
                            active['title'].toString(),
                            style: const TextStyle(
                                fontSize: 16, fontWeight: FontWeight.bold),
                          ),
                          const SizedBox(height: 8),
                          Text(active['prompt'].toString()),
                          const SizedBox(height: 12),
                          Row(
                            children: [
                              Expanded(
                                child: OutlinedButton.icon(
                                  onPressed: _submitting ? null : _toggleRecord,
                                  icon: Icon(_recording ? Icons.stop : Icons.mic),
                                  label: Text(
                                    _recording
                                        ? 'Stop (${_recSeconds.toStringAsFixed(1)}s)'
                                        : (_recordedPath != null ? 'Re-Record Voice' : 'Record Voice'),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _respCtrl,
                            maxLines: 4,
                            decoration: const InputDecoration(
                                labelText: 'Your Response'),
                          ),
                          const SizedBox(height: 12),
                          ElevatedButton(
                            onPressed: _submitting || _recording ? null : _submit,
                            child: Text(_submitting
                                ? 'Submitting...'
                                : 'Complete Challenge'),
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
                if (_feedbackMsg != null) ...[
                  const SizedBox(height: 12),
                  StatusBannerCard(
                    message: _feedbackMsg!,
                    color: AppColors.successGreen,
                    icon: Icons.check_circle_outline,
                  ),
                ],
              ],
            ),
    );
  }
}
