import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/common_widgets.dart';

class VocabularyStudyScreen extends StatefulWidget {
  final String initialSection;
  const VocabularyStudyScreen({super.key, this.initialSection = 'vocabulary'});

  @override
  State<VocabularyStudyScreen> createState() => _VocabularyStudyScreenState();
}

class _VocabularyStudyScreenState extends State<VocabularyStudyScreen> {
  final TextEditingController _topicCtrl =
      TextEditingController(text: 'software engineering & interviews');
  final TextEditingController _setTitleCtrl = TextEditingController();
  final TextEditingController _termCtrl = TextEditingController();
  final TextEditingController _meaningCtrl = TextEditingController();

  late String _section = widget.initialSection;
  List<Map<String, dynamic>> _words = [];
  List<Map<String, dynamic>> _studySets = [];
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadSets();
  }

  @override
  void dispose() {
    _topicCtrl.dispose();
    _setTitleCtrl.dispose();
    _termCtrl.dispose();
    _meaningCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadSets() async {
    try {
      final sets =
          await context.read<AppAuthProvider>().aiApiService.fetchStudySets();
      if (mounted) setState(() => _studySets = sets);
    } catch (_) {}
  }

  Future<void> _generateVocab() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .fetchDailyVocabulary(
              topic: _topicCtrl.text.trim(), level: 'intermediate');
      setState(() {
        _words = ((res['daily_words'] as List<dynamic>?) ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
      });
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _createSet() async {
    if (_setTitleCtrl.text.trim().isEmpty || _termCtrl.text.trim().isEmpty)
      return;
    try {
      await context.read<AppAuthProvider>().aiApiService.createStudySet(
            title: _setTitleCtrl.text.trim(),
            term: _termCtrl.text.trim(),
            meaning: _meaningCtrl.text.trim(),
          );
      _setTitleCtrl.clear();
      _termCtrl.clear();
      _meaningCtrl.clear();
      await _loadSets();
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    }
  }

  @override
  Widget build(BuildContext context) {
    final isStudySets = _section == 'study_sets';

    return Scaffold(
      appBar: AppBar(
        title: Text(
          isStudySets ? 'Personalized Study Sets' : 'Vocabulary Coach',
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(value: 'vocabulary', label: Text('Vocabulary Coach')),
              ButtonSegment(value: 'study_sets', label: Text('Study Sets')),
            ],
            selected: {_section},
            onSelectionChanged: (sel) => setState(() => _section = sel.first),
          ),
          const SizedBox(height: 14),
          if (!isStudySets) ...[
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    TextField(
                      controller: _topicCtrl,
                      decoration:
                          const InputDecoration(labelText: 'Vocabulary Topic'),
                    ),
                    const SizedBox(height: 10),
                    ElevatedButton(
                      onPressed: _busy ? null : _generateVocab,
                      child: Text(
                          _busy ? 'Generating...' : 'Generate Daily Workplace Vocabulary'),
                    ),
                  ],
                ),
              ),
            ),
            ..._words.map(
              (w) => Card(
                margin: const EdgeInsets.only(top: 10),
                child: ListTile(
                  title: Text('${w['word']} (${w['part_of_speech']})',
                      style: const TextStyle(fontWeight: FontWeight.bold)),
                  subtitle:
                      Text('${w['meaning']}\nExample: ${w['workplace_example']}'),
                ),
              ),
            ),
          ],
          if (_error != null) ...[
            const SizedBox(height: 10),
            StatusBannerCard(
                message: _error!,
                color: AppColors.errorRose,
                icon: Icons.error_outline),
          ],
          if (isStudySets) ...[
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text('Create Personalized Study Set (${_studySets.length})',
                        style: const TextStyle(fontWeight: FontWeight.bold)),
                    const SizedBox(height: 8),
                    TextField(
                      controller: _setTitleCtrl,
                      decoration: const InputDecoration(labelText: 'Set Title'),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: _termCtrl,
                      decoration:
                          const InputDecoration(labelText: 'Word / Phrase'),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: _meaningCtrl,
                      decoration: const InputDecoration(labelText: 'Meaning'),
                    ),
                    const SizedBox(height: 10),
                    FilledButton(
                        onPressed: _createSet,
                        child: const Text('Save Study Set')),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            if (_studySets.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(16),
                  child: Text(
                    'No saved study sets yet. Create your first custom word list above.',
                    style: TextStyle(color: AppColors.textMuted),
                  ),
                ),
              )
            else
              ..._studySets.map((s) {
                final items = ((s['items'] as List<dynamic>?) ?? []);
                return Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          (s['title'] ?? 'Study Set').toString(),
                          style: const TextStyle(
                              fontWeight: FontWeight.bold, fontSize: 15),
                        ),
                        const SizedBox(height: 6),
                        ...items.map((it) {
                          final m = Map<String, dynamic>.from(it as Map);
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 4),
                            child: Text('• ${m['term']}: ${m['meaning']}'),
                          );
                        }),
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
