import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

class GroupDiscussionScreen extends StatefulWidget {
  const GroupDiscussionScreen({super.key});

  @override
  State<GroupDiscussionScreen> createState() => _GroupDiscussionScreenState();
}

class _GroupDiscussionScreenState extends State<GroupDiscussionScreen> {
  final AudioRecorderService _recorder = AudioRecorderService();
  final TextEditingController _msgCtrl = TextEditingController();

  List<String> _topics = [
    'Should AI tools be allowed in university exams and technical interviews?',
  ];
  String _topic =
      'Should AI tools be allowed in university exams and technical interviews?';
  List<Map<String, dynamic>> _participants = [];
  List<Map<String, dynamic>> _turns = [];
  bool _started = false;
  bool _busy = false;
  bool _isRecording = false;
  double _duration = 0;
  String? _recordedPath;
  String? _error;
  Map<String, dynamic>? _report;

  @override
  void initState() {
    super.initState();
    _loadTopics();
  }

  @override
  void dispose() {
    _recorder.dispose();
    _msgCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadTopics() async {
    try {
      final list =
          await context.read<AppAuthProvider>().aiApiService.fetchGDTopics();
      if (list.isNotEmpty && mounted) {
        setState(() {
          _topics = list;
          _topic = list.first;
        });
      }
    } catch (_) {}
  }

  Future<void> _startGD() async {
    setState(() {
      _busy = true;
      _error = null;
      _report = null;
    });
    try {
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .startGroupDiscussion(
            topic: _topic,
            userStance: 'balanced',
          );
      if (res['ai_configured'] != true) {
        setState(() => _error = res['setup_message']?.toString());
        return;
      }
      setState(() {
        _participants = ((res['participants'] as List<dynamic>?) ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
        _turns = ((res['turns'] as List<dynamic>?) ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
        _started = true;
      });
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
          final res = await context
              .read<AppAuthProvider>()
              .aiApiService
              .transcribeAudio(filePath: path, durationSeconds: _duration);
          if (res['configured'] == true) {
            _msgCtrl.text = (res['transcript'] ?? '').toString();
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

  Future<void> _sendTurn() async {
    final msg = _msgCtrl.text.trim();
    if (msg.isEmpty || !_started) return;
    final userTurn = {
      'speaker': 'You',
      'role': 'Candidate',
      'is_user': true,
      'message': msg
    };
    final updated = [..._turns, userTurn];
    setState(() {
      _turns = updated;
      _msgCtrl.clear();
      _busy = true;
    });
    try {
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .respondInGroupDiscussion(
            topic: _topic,
            participants: _participants,
            history: updated,
            userMessage: msg,
          );
      final newTurns = ((res['new_turns'] as List<dynamic>?) ?? [])
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
      setState(() => _turns = [...updated, ...newTurns]);
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _evaluate() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .evaluateGroupDiscussion(
            topic: _topic,
            history: _turns,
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
      appBar: AppBar(title: const Text('AI Group Discussion Simulator')),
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
                    initialValue:
                        _topics.contains(_topic) ? _topic : _topics.first,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'GD Topic'),
                    items: _topics
                        .map((t) => DropdownMenuItem(
                            value: t,
                            child: Text(t, overflow: TextOverflow.ellipsis)))
                        .toList(),
                    onChanged: (v) {
                      if (v != null) setState(() => _topic = v);
                    },
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton(
                    onPressed: _busy ? null : _startGD,
                    child: Text(_started
                        ? 'Restart Group Discussion'
                        : 'Start Discussion'),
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
          if (_started) ...[
            const SizedBox(height: 12),
            ..._turns.map((t) {
              final isUser = t['is_user'] == true;
              return Align(
                alignment:
                    isUser ? Alignment.centerRight : Alignment.centerLeft,
                child: Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isUser ? AppColors.primaryNavy : Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AppColors.borderLight),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${t['speaker']} (${t['role']})',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: isUser
                              ? AppColors.accentSky
                              : AppColors.secondaryPurple,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        (t['message'] ?? '').toString(),
                        style: TextStyle(
                            color: isUser ? Colors.white : AppColors.textDark),
                      ),
                    ],
                  ),
                ),
              );
            }),
            const SizedBox(height: 8),
            Row(
              children: [
                IconButton.filledTonal(
                  onPressed: _toggleRecord,
                  icon: Icon(_isRecording ? Icons.stop : Icons.mic),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: _msgCtrl,
                    decoration: const InputDecoration(
                        hintText: 'Your GD contribution...'),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  onPressed: _busy ? null : _sendTurn,
                  icon: const Icon(Icons.send),
                ),
              ],
            ),
            const SizedBox(height: 10),
            OutlinedButton(
              onPressed: _busy ? null : _evaluate,
              child: const Text('Finish & Evaluate Participation'),
            ),
          ],
          if (_report != null && _report!['scores'] != null) ...[
            const SizedBox(height: 12),
            ScoreMetricCard(
              label: 'GD Overall Score',
              score:
                  ((_report!['scores'] as Map)['overall'] as num?)?.toDouble(),
            ),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Text((_report!['summary'] ?? '').toString()),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
