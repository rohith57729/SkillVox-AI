import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

enum LabSimMode { debate, viva, salary, meeting }

class LabConversationScreen extends StatefulWidget {
  final LabSimMode mode;
  const LabConversationScreen({super.key, required this.mode});

  @override
  State<LabConversationScreen> createState() => _LabConversationScreenState();
}

class _LabConversationScreenState extends State<LabConversationScreen> {
  final AudioRecorderService _recorder = AudioRecorderService();
  final TextEditingController _field1Ctrl = TextEditingController();
  final TextEditingController _field2Ctrl = TextEditingController();
  final TextEditingController _msgCtrl = TextEditingController();

  final List<Map<String, String>> _history = [];
  List<Map<String, String>> _participants = [];
  bool _started = false;
  bool _busy = false;
  bool _isRecording = false;
  double _duration = 0;
  String? _error;
  Map<String, dynamic>? _report;

  @override
  void initState() {
    super.initState();
    switch (widget.mode) {
      case LabSimMode.debate:
        _field1Ctrl.text = 'AI coding assistants help students learn faster.';
        _field2Ctrl.text = 'for';
      case LabSimMode.viva:
        _field1Ctrl.text = 'SkillVox AI Communication System';
        _field2Ctrl.text = 'Computer Science';
      case LabSimMode.salary:
        _field1Ctrl.text = 'Junior Software Engineer';
        _field2Ctrl.text = '7.5 LPA -> 9.0 LPA';
        _started = true;
      case LabSimMode.meeting:
        _field1Ctrl.text = 'Sprint Standup & Project Update';
    }
  }

  @override
  void dispose() {
    _recorder.dispose();
    _field1Ctrl.dispose();
    _field2Ctrl.dispose();
    _msgCtrl.dispose();
    super.dispose();
  }

  String get _title {
    switch (widget.mode) {
      case LabSimMode.debate:
        return 'AI Debate Arena';
      case LabSimMode.viva:
        return 'AI Viva & Academic Presentation Simulator';
      case LabSimMode.salary:
        return 'AI Salary Negotiation Simulator';
      case LabSimMode.meeting:
        return 'Virtual Workplace Meeting Simulator';
    }
  }

  Future<void> _startSession() async {
    setState(() {
      _busy = true;
      _error = null;
      _report = null;
      _history.clear();
    });
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      if (widget.mode == LabSimMode.debate) {
        final res = await api.startDebate(
          topic: _field1Ctrl.text.trim(),
          userStance: _field2Ctrl.text.trim() == 'against' ? 'against' : 'for',
        );
        final msg = [res['ai_rebuttal'], res['follow_up_question']]
            .where((e) => e != null)
            .join(' ');
        _history.add({'speaker': 'AI Opponent', 'message': msg});
      } else if (widget.mode == LabSimMode.viva) {
        final res = await api.sendVivaTurn(
          projectTitle: _field1Ctrl.text.trim(),
          subject: _field2Ctrl.text.trim(),
          history: [],
          userAnswer: '',
        );
        final msg = [res['examiner_comment'], res['next_question']]
            .where((e) => e != null)
            .join(' ');
        _history.add({'speaker': 'Examiner', 'message': msg});
      } else if (widget.mode == LabSimMode.meeting) {
        final res = await api.startMeeting(_field1Ctrl.text.trim());
        _participants = ((res['participants'] as List<dynamic>?) ?? [])
            .map((e) => Map<String, String>.from(
                (e as Map).map((k, v) => MapEntry(k.toString(), v.toString()))))
            .toList();
        for (final t in (res['turns'] as List<dynamic>?) ?? []) {
          final m = t as Map;
          _history.add({
            'speaker': m['speaker'].toString(),
            'message': m['message'].toString()
          });
        }
      }
      setState(() => _started = true);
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
        });
        if (path != null && mounted) {
          final stt = await context
              .read<AppAuthProvider>()
              .aiApiService
              .transcribeAudio(filePath: path, durationSeconds: _duration);
          if (stt['configured'] == true) {
            _msgCtrl.text = (stt['transcript'] ?? '').toString();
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
    final text = _msgCtrl.text.trim();
    if (text.isEmpty) return;
    setState(() {
      _history.add({'speaker': 'You', 'message': text});
      _msgCtrl.clear();
      _busy = true;
      _error = null;
    });
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      if (widget.mode == LabSimMode.debate) {
        final res = await api.sendDebateTurn(
          topic: _field1Ctrl.text.trim(),
          userStance: _field2Ctrl.text.trim() == 'against' ? 'against' : 'for',
          history: _history,
          userArgument: text,
        );
        final msg = [res['ai_rebuttal'], res['follow_up_question']]
            .where((e) => e != null)
            .join(' ');
        _history.add({'speaker': 'AI Opponent', 'message': msg});
      } else if (widget.mode == LabSimMode.viva) {
        final res = await api.sendVivaTurn(
          projectTitle: _field1Ctrl.text.trim(),
          subject: _field2Ctrl.text.trim(),
          history: _history,
          userAnswer: text,
        );
        final msg = [res['examiner_comment'], res['next_question']]
            .where((e) => e != null)
            .join(' ');
        _history.add({'speaker': 'Examiner', 'message': msg});
      } else if (widget.mode == LabSimMode.salary) {
        final parts = _field2Ctrl.text.split('->');
        final res = await api.sendSalaryTurn(
          role: _field1Ctrl.text.trim(),
          offeredSalary: parts.first.trim(),
          targetSalary: parts.length > 1 ? parts[1].trim() : 'Higher',
          history: _history,
          userMessage: text,
        );
        _history.add({
          'speaker': 'HR Recruiter',
          'message': (res['recruiter_reply'] ?? '').toString()
        });
      } else {
        final res = await api.sendMeetingTurn(
          scenario: _field1Ctrl.text.trim(),
          participants: _participants,
          history: _history,
          userMessage: text,
        );
        for (final t in (res['new_turns'] as List<dynamic>?) ?? []) {
          final m = t as Map;
          _history.add({
            'speaker': m['speaker'].toString(),
            'message': m['message'].toString()
          });
        }
      }
      setState(() {});
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _evaluate() async {
    if (_history.isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      Map<String, dynamic> res;
      if (widget.mode == LabSimMode.debate) {
        res = await api.evaluateDebate(
          topic: _field1Ctrl.text.trim(),
          userStance: _field2Ctrl.text.trim() == 'against' ? 'against' : 'for',
          history: _history,
        );
      } else if (widget.mode == LabSimMode.viva) {
        res = await api.evaluateViva(
          projectTitle: _field1Ctrl.text.trim(),
          subject: _field2Ctrl.text.trim(),
          history: _history,
        );
      } else if (widget.mode == LabSimMode.salary) {
        final parts = _field2Ctrl.text.split('->');
        res = await api.evaluateSalary(
          role: _field1Ctrl.text.trim(),
          offeredSalary: parts.first.trim(),
          targetSalary: parts.length > 1 ? parts[1].trim() : 'Higher',
          history: _history,
        );
      } else {
        res = await api.evaluateMeeting(
            scenario: _field1Ctrl.text.trim(), history: _history);
      }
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
      appBar: AppBar(title: Text(_title)),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                TextField(
                  controller: _field1Ctrl,
                  decoration: InputDecoration(
                    labelText: widget.mode == LabSimMode.viva
                        ? 'Project Title'
                        : (widget.mode == LabSimMode.salary
                            ? 'Target Role'
                            : 'Topic / Scenario'),
                  ),
                ),
                if (widget.mode != LabSimMode.meeting) ...[
                  const SizedBox(height: 8),
                  TextField(
                    controller: _field2Ctrl,
                    decoration: InputDecoration(
                      labelText: widget.mode == LabSimMode.debate
                          ? 'Stance (for / against)'
                          : (widget.mode == LabSimMode.viva
                              ? 'Subject'
                              : 'Offer -> Target'),
                    ),
                  ),
                ],
                const SizedBox(height: 8),
                Row(
                  children: [
                    if (widget.mode != LabSimMode.salary)
                      Expanded(
                        child: ElevatedButton(
                          onPressed: _busy ? null : _startSession,
                          child: Text(_started ? 'Restart' : 'Start Session'),
                        ),
                      ),
                    if (_started && _history.isNotEmpty) ...[
                      if (widget.mode != LabSimMode.salary)
                        const SizedBox(width: 8),
                      Expanded(
                        child: OutlinedButton(
                          onPressed: _busy ? null : _evaluate,
                          child: const Text('Finish & Report'),
                        ),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: StatusBannerCard(
                message: _error!,
                color: AppColors.errorRose,
                icon: Icons.error_outline,
              ),
            ),
          if (_report != null)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              child: SizedBox(
                height: 220,
                child: SingleChildScrollView(
                  child: LabReportCard(
                    report: _report!,
                    title: 'Overall Performance',
                  ),
                ),
              ),
            ),
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.all(12),
              itemCount: _history.length,
              itemBuilder: (_, idx) {
                final h = _history[idx];
                final isUser = h['speaker'] == 'You';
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
                    child: Text(
                      '${h['speaker']}: ${h['message']}',
                      style: TextStyle(
                          color: isUser ? Colors.white : AppColors.textDark),
                    ),
                  ),
                );
              },
            ),
          ),
          if (_started)
            Padding(
              padding: const EdgeInsets.all(12),
              child: Row(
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
                          hintText: 'Speak or type your message...'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    onPressed: _busy ? null : _sendTurn,
                    icon: const Icon(Icons.send),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
