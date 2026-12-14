import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../services/audio_recorder_service.dart';
import '../../widgets/common_widgets.dart';

class RoleplayStudioScreen extends StatefulWidget {
  final String initialMode;
  const RoleplayStudioScreen({super.key, this.initialMode = 'roleplay'});

  @override
  State<RoleplayStudioScreen> createState() => _RoleplayStudioScreenState();
}

class _RoleplayStudioScreenState extends State<RoleplayStudioScreen> {
  static const List<String> _scenarios = [
    'Job interview for a Software Engineer role',
    'Self-introduction at a career fair',
    'Classroom project presentation Q&A',
    'Salary negotiation with HR',
    'Handling a frustrated customer complaint',
    'Business client project scope meeting',
    'Workplace status update with manager',
    'Open-ended everyday fluency chat',
  ];

  final AudioRecorderService _recorder = AudioRecorderService();
  final TextEditingController _msgCtrl = TextEditingController();
  late final TextEditingController _scenarioCtrl;

  late String _mode = widget.initialMode;
  List<Map<String, dynamic>> _personas = [];
  Map<String, dynamic> _persona = {
    'name': 'Priya Sharma',
    'role': 'HR Interviewer',
    'personality': 'Warm, structured',
    'communication_style': 'supportive yet probing',
    'difficulty': 'intermediate',
    'speaking_behavior': 'asks follow-up questions',
  };
  final List<Map<String, String>> _history = [];
  Map<String, dynamic>? _evaluation;
  bool _busy = false;
  bool _isRecording = false;
  double _duration = 0;
  String? _error;

  @override
  void initState() {
    super.initState();
    final initialScenario = _mode == 'challenging'
        ? 'Salary negotiation with HR'
        : (_mode == 'open_conversation'
            ? 'Open-ended everyday fluency chat'
            : _scenarios.first);
    _scenarioCtrl = TextEditingController(text: initialScenario);
    _loadPersonas();
  }

  @override
  void dispose() {
    _recorder.dispose();
    _msgCtrl.dispose();
    _scenarioCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadPersonas() async {
    try {
      final res =
          await context.read<AppAuthProvider>().aiApiService.fetchPersonas();
      final builtin = ((res['builtin'] as List<dynamic>?) ?? [])
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
      final custom = ((res['custom'] as List<dynamic>?) ?? [])
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
      final all = [...builtin, ...custom];
      if (all.isNotEmpty && mounted) {
        setState(() {
          _personas = all;
          _persona = all.first;
        });
      }
    } catch (_) {}
  }

  Future<void> _openCreatePersonaDialog() async {
    final nameCtrl = TextEditingController();
    final roleCtrl = TextEditingController();
    final personalityCtrl = TextEditingController();
    var difficulty = 'intermediate';

    final created = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Create Custom AI Persona'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(labelText: 'Persona Name *'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: roleCtrl,
                decoration: const InputDecoration(labelText: 'Role (e.g. Strict CTO) *'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: personalityCtrl,
                decoration: const InputDecoration(labelText: 'Personality / Style'),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: difficulty,
                decoration: const InputDecoration(labelText: 'Difficulty'),
                items: const [
                  DropdownMenuItem(value: 'beginner', child: Text('Beginner')),
                  DropdownMenuItem(value: 'intermediate', child: Text('Intermediate')),
                  DropdownMenuItem(value: 'advanced', child: Text('Advanced')),
                ],
                onChanged: (v) => difficulty = v ?? 'intermediate',
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Save Persona'),
          ),
        ],
      ),
    );

    if (created == true &&
        nameCtrl.text.trim().isNotEmpty &&
        roleCtrl.text.trim().isNotEmpty &&
        mounted) {
      setState(() => _busy = true);
      try {
        final saved = await context
            .read<AppAuthProvider>()
            .aiApiService
            .createCustomPersona(
              name: nameCtrl.text.trim(),
              role: roleCtrl.text.trim(),
              personality: personalityCtrl.text.trim().isEmpty
                  ? 'Realistic and engaging'
                  : personalityCtrl.text.trim(),
              difficulty: difficulty,
            );
        if (mounted) {
          setState(() {
            _personas = [..._personas, saved];
            _persona = saved;
          });
        }
      } catch (err) {
        if (mounted) {
          setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
        }
      } finally {
        if (mounted) setState(() => _busy = false);
      }
    }

    nameCtrl.dispose();
    roleCtrl.dispose();
    personalityCtrl.dispose();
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
            _msgCtrl.text = stt['transcript'].toString();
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

  Future<void> _send() async {
    final text = _msgCtrl.text.trim();
    if (text.isEmpty) return;
    setState(() {
      _history.add({'speaker': 'You', 'message': text});
      _msgCtrl.clear();
      _busy = true;
      _error = null;
      _evaluation = null;
    });
    try {
      final res =
          await context.read<AppAuthProvider>().aiApiService.sendRoleplayTurn(
                scenario: _scenarioCtrl.text.trim(),
                mode: _mode,
                persona: _persona,
                history: _history,
                userMessage: text,
              );
      if (res['ai_configured'] != true) {
        setState(() => _error = res['setup_message']?.toString());
      } else {
        final reply = [res['ai_reply'], res['follow_up_question']]
            .where((e) => e != null && e.toString().isNotEmpty)
            .join(' ');
        setState(() {
          _history
              .add({'speaker': _persona['name'].toString(), 'message': reply});
        });
      }
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _evaluateSession() async {
    if (_history.isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .evaluateRoleplay(
            scenario: _scenarioCtrl.text.trim(),
            mode: _mode,
            personaName: _persona['name'].toString(),
            history: _history,
          );
      if (mounted) setState(() => _evaluation = res);
    } catch (err) {
      if (mounted) {
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  String get _screenTitle {
    switch (_mode) {
      case 'open_conversation':
        return 'Open-Ended Chat';
      case 'challenging':
        return 'Challenging Conversations';
      default:
        return 'AI Roleplay Simulator';
    }
  }

  @override
  Widget build(BuildContext context) {
    final personaNames =
        _personas.map((p) => p['name'].toString()).toSet().toList();
    final selectedPersonaName = personaNames.contains(_persona['name'].toString())
        ? _persona['name'].toString()
        : (personaNames.isNotEmpty ? personaNames.first : null);
    const validModes = [
      'roleplay',
      'open_conversation',
      'challenging',
      'interview_roleplay'
    ];
    final safeMode = validModes.contains(_mode) ? _mode : 'roleplay';
    final selectedScenario = _scenarios.contains(_scenarioCtrl.text)
        ? _scenarioCtrl.text
        : _scenarios.first;

    return Scaffold(
      appBar: AppBar(
        title: Text(_screenTitle),
        actions: [
          IconButton(
            icon: const Icon(Icons.person_add_alt_1_outlined),
            tooltip: 'Create Custom Persona',
            onPressed: _busy ? null : _openCreatePersonaDialog,
          ),
          if (_history.isNotEmpty)
            TextButton(
              onPressed: _busy ? null : _evaluateSession,
              child: const Text('Evaluate'),
            ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                DropdownButtonFormField<String>(
                  initialValue: safeMode,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Mode'),
                  items: const [
                    DropdownMenuItem(
                        value: 'roleplay', child: Text('Interactive Roleplay')),
                    DropdownMenuItem(
                        value: 'open_conversation',
                        child: Text('Open-Ended Chat')),
                    DropdownMenuItem(
                        value: 'challenging',
                        child: Text('Challenging Conversation')),
                    DropdownMenuItem(
                        value: 'interview_roleplay',
                        child: Text('AI Interview Roleplay')),
                  ],
                  onChanged: (v) => setState(() => _mode = v ?? 'roleplay'),
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: selectedScenario,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Scenario'),
                  items: _scenarios
                      .map((s) => DropdownMenuItem(
                            value: s,
                            child: Text(s, overflow: TextOverflow.ellipsis),
                          ))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setState(() => _scenarioCtrl.text = v);
                  },
                ),
                if (_personas.isNotEmpty && selectedPersonaName != null) ...[
                  const SizedBox(height: 8),
                  DropdownButtonFormField<String>(
                    initialValue: selectedPersonaName,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'AI Persona'),
                    items: _personas
                        .map((p) => DropdownMenuItem(
                              value: p['name'].toString(),
                              child: Text('${p['name']} (${p['role']})',
                                  overflow: TextOverflow.ellipsis),
                            ))
                        .toList(),
                    onChanged: (v) {
                      final found = _personas.firstWhere(
                        (p) => p['name'] == v,
                        orElse: () => _persona,
                      );
                      setState(() => _persona = found);
                    },
                  ),
                ],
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
          if (_evaluation != null)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              child: SizedBox(
                height: 220,
                child: SingleChildScrollView(
                  child: LabReportCard(
                    report: {
                      ..._evaluation!,
                      'overall_score': (_evaluation!['scores'] is Map)
                          ? ((_evaluation!['scores'] as Map)['overall'] ??
                              (_evaluation!['scores'] as Map).values.firstOrNull)
                          : null,
                    },
                    title: 'Roleplay Performance',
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
                        color: isUser ? Colors.white : AppColors.textDark,
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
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
                        hintText: 'Speak or type response...'),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  onPressed: _busy ? null : _send,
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
