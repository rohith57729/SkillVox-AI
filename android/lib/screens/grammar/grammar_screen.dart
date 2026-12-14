import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_constants.dart';
import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/common_widgets.dart';

class GrammarScreen extends StatefulWidget {
  const GrammarScreen({super.key});

  @override
  State<GrammarScreen> createState() => _GrammarScreenState();
}

class _GrammarScreenState extends State<GrammarScreen> {
  final TextEditingController _textCtrl = TextEditingController(
      text: AppConstants.grammarExercises.first['starter']);

  int _exerciseIdx = 0;
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _result;

  @override
  void dispose() {
    _textCtrl.dispose();
    super.dispose();
  }

  Future<void> _analyze() async {
    final text = _textCtrl.text.trim();
    if (text.isEmpty) {
      setState(
          () => _error = 'Enter a sentence or short paragraph to analyze.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      final res = await api.analyzeGrammar(
        text: text,
        question: AppConstants.grammarExercises[_exerciseIdx]['title'],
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
    final exercise = AppConstants.grammarExercises[_exerciseIdx];

    return Scaffold(
      appBar: AppBar(title: const Text('Grammar & Vocabulary Improvement')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children:
                  List.generate(AppConstants.grammarExercises.length, (i) {
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text('Exercise ${i + 1}'),
                    selected: _exerciseIdx == i,
                    onSelected: (_) {
                      setState(() {
                        _exerciseIdx = i;
                        _textCtrl.text =
                            AppConstants.grammarExercises[i]['starter'] ?? '';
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
                  Text(
                    exercise['title'] ?? '',
                    style: const TextStyle(
                        fontWeight: FontWeight.bold, fontSize: 16),
                  ),
                  const SizedBox(height: 4),
                  Text(exercise['prompt'] ?? '',
                      style: const TextStyle(color: AppColors.textMuted)),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _textCtrl,
                    maxLines: 4,
                    decoration: const InputDecoration(labelText: 'Your Text'),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton(
                    onPressed: _busy ? null : _analyze,
                    child: _busy
                        ? const SizedBox(
                            height: 18,
                            width: 18,
                            child: CircularProgressIndicator(
                                strokeWidth: 2, color: Colors.white),
                          )
                        : const Text('Check Grammar & Vocabulary'),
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
          if (_result != null) ...[
            const SizedBox(height: 12),
            if (_result!['ai_configured'] != true &&
                _result!['setup_message'] != null)
              StatusBannerCard(message: _result!['setup_message'] as String)
            else ...[
              ScoreMetricCard(
                label: 'Grammar Score',
                score: (_result!['grammar_score'] as num?)?.toDouble(),
                accentColor: AppColors.secondaryPurple,
              ),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (_result!['corrected_text'] != null) ...[
                        const Text('Corrected Version',
                            style: TextStyle(fontWeight: FontWeight.bold)),
                        const SizedBox(height: 4),
                        Text(_result!['corrected_text'] as String),
                        const SizedBox(height: 10),
                      ],
                      ...((_result!['vocabulary_suggestions']
                                  as List<dynamic>?) ??
                              [])
                          .map((v) => Text('• $v')),
                    ],
                  ),
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }
}
