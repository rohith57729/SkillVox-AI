import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/common_widgets.dart';

class LanguageTutorScreen extends StatefulWidget {
  final String initialSection;
  const LanguageTutorScreen({super.key, this.initialSection = 'tutor'});

  @override
  State<LanguageTutorScreen> createState() => _LanguageTutorScreenState();
}

class _LanguageTutorScreenState extends State<LanguageTutorScreen> {
  final TextEditingController _msgCtrl = TextEditingController();

  List<Map<String, dynamic>> _languages = [];
  String _nativeLang = 'Telugu';
  String _targetLang = 'English';
  String _mode = 'conversation';
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _tutorReply;

  @override
  void initState() {
    super.initState();
    _loadCapabilities();
  }

  @override
  void dispose() {
    _msgCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadCapabilities() async {
    try {
      final langs = await context
          .read<AppAuthProvider>()
          .aiApiService
          .fetchLanguageCapabilities();
      if (mounted) setState(() => _languages = langs);
    } catch (_) {}
  }

  Future<void> _savePreferences() async {
    setState(() => _busy = true);
    try {
      await context
          .read<AppAuthProvider>()
          .aiApiService
          .saveLanguagePreferences(
            nativeLanguage: _nativeLang,
            targetLanguage: _targetLang,
            englishAccent: 'en-US',
          );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Saved: $_nativeLang -> $_targetLang')),
      );
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _askTutor() async {
    if (_msgCtrl.text.trim().isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res =
          await context.read<AppAuthProvider>().aiApiService.runBilingualTutor(
                nativeLanguage: _nativeLang,
                targetLanguage: _targetLang,
                mode: _mode,
                userMessage: _msgCtrl.text.trim(),
              );
      setState(() => _tutorReply = res);
    } catch (err) {
      setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final langNames = (_languages.isNotEmpty
            ? _languages.map((l) => l['name'].toString()).toList()
            : [
                'English',
                'Telugu',
                'Hindi',
                'Tamil',
                'Kannada',
                'Malayalam',
                'Spanish',
                'French',
                'German',
                'Japanese',
                'Korean',
                'Arabic',
              ])
        .toSet()
        .toList();
    final safeNative =
        langNames.contains(_nativeLang) ? _nativeLang : langNames.first;
    final safeTarget =
        langNames.contains(_targetLang) ? _targetLang : langNames.first;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          widget.initialSection == 'preferences'
              ? 'Language Preferences'
              : 'Multilingual Tutor',
        ),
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
                  DropdownButtonFormField<String>(
                    initialValue: safeNative,
                    isExpanded: true,
                    decoration:
                        const InputDecoration(labelText: 'Native Language'),
                    items: langNames
                        .map((n) => DropdownMenuItem(value: n, child: Text(n)))
                        .toList(),
                    onChanged: (v) =>
                        setState(() => _nativeLang = v ?? safeNative),
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: safeTarget,
                    isExpanded: true,
                    decoration:
                        const InputDecoration(labelText: 'Target Language'),
                    items: langNames
                        .map((n) => DropdownMenuItem(value: n, child: Text(n)))
                        .toList(),
                    onChanged: (v) =>
                        setState(() => _targetLang = v ?? safeTarget),
                  ),
                  const SizedBox(height: 10),
                  OutlinedButton(
                      onPressed: _busy ? null : _savePreferences,
                      child: const Text('Save Language Preferences')),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  DropdownButtonFormField<String>(
                    initialValue: _mode,
                    decoration:
                        const InputDecoration(labelText: 'Learning Mode'),
                    items: const [
                      DropdownMenuItem(
                          value: 'conversation',
                          child: Text('Conversation Practice')),
                      DropdownMenuItem(
                          value: 'grammar_explanation',
                          child: Text('Grammar Explanation')),
                      DropdownMenuItem(
                          value: 'translation', child: Text('Translation')),
                      DropdownMenuItem(
                          value: 'interview',
                          child: Text('Multilingual Interview')),
                      DropdownMenuItem(
                          value: 'vocabulary', child: Text('Vocabulary')),
                    ],
                    onChanged: (v) =>
                        setState(() => _mode = v ?? 'conversation'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _msgCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(
                        labelText: 'Enter phrase or question'),
                  ),
                  const SizedBox(height: 10),
                  ElevatedButton(
                    onPressed: _busy ? null : _askTutor,
                    child: Text(_busy ? 'Thinking...' : 'Ask Bilingual Tutor'),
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
          if (_tutorReply != null &&
              _tutorReply!['reply_in_target'] != null) ...[
            const SizedBox(height: 12),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$_targetLang: ${_tutorReply!['reply_in_target']}',
                      style: const TextStyle(
                          fontWeight: FontWeight.bold, fontSize: 15),
                    ),
                    const SizedBox(height: 8),
                    Text(
                        '$_nativeLang Explanation: ${_tutorReply!['explanation_in_native'] ?? ""}'),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
