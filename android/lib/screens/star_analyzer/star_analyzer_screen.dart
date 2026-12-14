import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/common_widgets.dart';

class StarAnalyzerScreen extends StatefulWidget {
  const StarAnalyzerScreen({super.key});

  @override
  State<StarAnalyzerScreen> createState() => _StarAnalyzerScreenState();
}

class _StarAnalyzerScreenState extends State<StarAnalyzerScreen> {
  final TextEditingController _qCtrl = TextEditingController(
    text:
        'Tell me about a time you solved a difficult problem under a tight deadline.',
  );
  final TextEditingController _aCtrl = TextEditingController();

  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _result;

  @override
  void dispose() {
    _qCtrl.dispose();
    _aCtrl.dispose();
    super.dispose();
  }

  Future<void> _analyze() async {
    if (_aCtrl.text.trim().length < 10) {
      setState(() => _error = 'Enter your behavioral interview answer first.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res =
          await context.read<AppAuthProvider>().aiApiService.analyzeStar(
                question: _qCtrl.text.trim(),
                answerText: _aCtrl.text.trim(),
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
    final sections = (_result?['sections'] as Map<String, dynamic>?) ?? {};
    final missing = ((_result?['missing_sections'] as List<dynamic>?) ?? [])
        .map((e) => e.toString())
        .toList();

    return Scaffold(
      appBar: AppBar(title: const Text('AI Answer Structure Analyzer (STAR)')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    controller: _qCtrl,
                    decoration:
                        const InputDecoration(labelText: 'Interview Question'),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _aCtrl,
                    maxLines: 5,
                    decoration: const InputDecoration(labelText: 'Your Answer'),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton(
                    onPressed: _busy ? null : _analyze,
                    child:
                        Text(_busy ? 'Analyzing...' : 'Analyze STAR Structure'),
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
              StatusBannerCard(message: _result!['setup_message'].toString())
            else ...[
              ScoreMetricCard(
                label: 'STAR Overall Score',
                score: (_result!['overall_score'] as num?)?.toDouble(),
              ),
              if (missing.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: StatusBannerCard(
                    message: 'Missing sections: ${missing.join(", ")}',
                  ),
                ),
              ...['situation', 'task', 'action', 'result'].map((key) {
                final sec = (sections[key] as Map<String, dynamic>?) ?? {};
                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    title: Text('${key.toUpperCase()} (${sec['score'] ?? 0}%)'),
                    subtitle: Text((sec['feedback'] ?? '').toString()),
                    trailing: Icon(
                      sec['present'] == true
                          ? Icons.check_circle
                          : Icons.cancel,
                      color: sec['present'] == true
                          ? AppColors.successGreen
                          : AppColors.errorRose,
                    ),
                  ),
                );
              }),
              if (_result!['improved_answer'] != null)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Structured Improved Answer',
                            style: TextStyle(fontWeight: FontWeight.bold)),
                        const SizedBox(height: 6),
                        Text(_result!['improved_answer'].toString()),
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
