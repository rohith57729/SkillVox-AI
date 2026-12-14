import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../config/app_navigation.dart';
import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/common_widgets.dart';

class WeaknessDetectorScreen extends StatefulWidget {
  const WeaknessDetectorScreen({super.key});

  @override
  State<WeaknessDetectorScreen> createState() => _WeaknessDetectorScreenState();
}

class _WeaknessDetectorScreenState extends State<WeaknessDetectorScreen> {
  Map<String, dynamic>? _report;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load(false);
  }

  Future<void> _load(bool refresh) async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = context.read<AppAuthProvider>().aiApiService;
      final res = await api.fetchWeaknessReport(refresh: refresh);
      if (mounted) setState(() => _report = res);
    } catch (err) {
      if (mounted)
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final repeated = ((_report?['repeated_mistakes'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
    final strengths = ((_report?['strengths'] as List<dynamic>?) ?? [])
        .map((e) => e.toString())
        .toList();
    final weaknesses = ((_report?['weaknesses'] as List<dynamic>?) ?? [])
        .map((e) => e.toString())
        .toList();
    final exercises =
        ((_report?['recommended_exercises'] as List<dynamic>?) ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('AI Communication Weakness Detector'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _loading ? null : () => _load(true),
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (_error != null)
                  StatusBannerCard(
                    message: _error!,
                    color: AppColors.errorRose,
                    icon: Icons.error_outline,
                  )
                else if (_report != null) ...[
                  if (_report!['setup_message'] != null) ...[
                    StatusBannerCard(
                        message: _report!['setup_message'].toString()),
                    const SizedBox(height: 12),
                  ],
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Sessions Analyzed: ${_report!['sessions_analyzed'] ?? 0}',
                            style: const TextStyle(
                              fontWeight: FontWeight.bold,
                              color: AppColors.secondaryPurple,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text((_report!['summary'] ?? '').toString()),
                          const SizedBox(height: 10),
                          Text(
                            'Avg Pace: ${_report!['average_wpm'] ?? 0} WPM • Total Fillers: ${_report!['total_filler_words'] ?? 0}',
                            style: const TextStyle(
                                fontSize: 12, color: AppColors.textMuted),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Repeated Mistakes',
                              style: TextStyle(fontWeight: FontWeight.bold)),
                          const SizedBox(height: 8),
                          if (repeated.isEmpty)
                            const Text('No recurring mistakes detected yet.')
                          else
                            ...repeated.map(
                              (r) => Padding(
                                padding: const EdgeInsets.only(bottom: 6),
                                child: Text(
                                    '• [${r['category']}] ${r['pattern']} (${r['occurrences']}x)'),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Strengths',
                              style: TextStyle(fontWeight: FontWeight.bold)),
                          ...strengths.map((s) => Text('• $s')),
                          const SizedBox(height: 10),
                          const Text('Weaknesses',
                              style: TextStyle(fontWeight: FontWeight.bold)),
                          ...weaknesses.map((w) => Text('• $w')),
                          const SizedBox(height: 10),
                          const Text('Recommended Exercises',
                              style: TextStyle(fontWeight: FontWeight.bold)),
                          const SizedBox(height: 6),
                          ...exercises.map((ex) => ListTile(
                                contentPadding: EdgeInsets.zero,
                                dense: true,
                                title: Text(
                                  (ex['title'] ?? '').toString(),
                                  style: const TextStyle(fontWeight: FontWeight.w600),
                                ),
                                subtitle: Text((ex['description'] ?? '').toString()),
                                trailing: const Icon(Icons.chevron_right),
                                onTap: () => openSkillvoxRoute(
                                  context,
                                  (ex['module_route'] ?? '').toString(),
                                ),
                              )),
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
