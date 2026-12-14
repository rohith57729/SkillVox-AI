import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/common_widgets.dart';
import 'digital_twin_heatmap_screen.dart';
import 'impromptu_listening_screen.dart';
import 'lab_conversation_screen.dart';

class _LabModuleEntry {
  final String title;
  final String description;
  final IconData icon;
  final Widget Function() builder;

  const _LabModuleEntry({
    required this.title,
    required this.description,
    required this.icon,
    required this.builder,
  });
}

class AdvancedLabHubScreen extends StatefulWidget {
  const AdvancedLabHubScreen({super.key});

  @override
  State<AdvancedLabHubScreen> createState() => _AdvancedLabHubScreenState();
}

class _AdvancedLabHubScreenState extends State<AdvancedLabHubScreen> {
  static final List<_LabModuleEntry> _labModules = [
    _LabModuleEntry(
      title: 'AI Debate Arena',
      description:
          'Debate opposite AI stances across categories with rebuttal & logic scoring.',
      icon: Icons.gavel,
      builder: () => const LabConversationScreen(mode: LabSimMode.debate),
    ),
    _LabModuleEntry(
      title: '60-Second Impromptu Challenge',
      description:
          '10s prep + 60s timed speaking drill with fluency, grammar & speed feedback.',
      icon: Icons.timer_outlined,
      builder: () => const ImpromptuChallengeScreen(),
    ),
    _LabModuleEntry(
      title: 'Active Listening Trainer',
      description:
          'Listen to spoken passages and answer comprehension MCQs + open questions.',
      icon: Icons.headphones_outlined,
      builder: () => const ActiveListeningScreen(),
    ),
    _LabModuleEntry(
      title: 'AI Viva & Academic Simulator',
      description:
          'Defend your project or subject in front of an AI college examiner.',
      icon: Icons.school_outlined,
      builder: () => const LabConversationScreen(mode: LabSimMode.viva),
    ),
    _LabModuleEntry(
      title: 'Personal Communication Digital Twin',
      description:
          'Adaptive coaching profile built from your real patterns (no voice cloning).',
      icon: Icons.psychology_outlined,
      builder: () => const DigitalTwinHeatmapScreen(showHeatmapFocus: false),
    ),
    _LabModuleEntry(
      title: 'AI Salary Negotiation Simulator',
      description:
          'Practice counteroffers, benefits & expectations with an HR hiring manager.',
      icon: Icons.attach_money,
      builder: () => const LabConversationScreen(mode: LabSimMode.salary),
    ),
    _LabModuleEntry(
      title: 'Virtual Workplace Meeting',
      description:
          'Practice updates & teamwork with AI Manager, Teammate, and Client Lead.',
      icon: Icons.groups_outlined,
      builder: () => const LabConversationScreen(mode: LabSimMode.meeting),
    ),
    _LabModuleEntry(
      title: 'Communication Weakness Heatmap',
      description:
          '8-skill color-coded visual heatmap updated automatically after each session.',
      icon: Icons.grid_view,
      builder: () => const DigitalTwinHeatmapScreen(showHeatmapFocus: true),
    ),
  ];

  List<Map<String, dynamic>> _reports = [];
  bool _loadingReports = true;

  @override
  void initState() {
    super.initState();
    _loadReports();
  }

  Future<void> _loadReports() async {
    try {
      final list =
          await context.read<AppAuthProvider>().aiApiService.fetchLabReports();
      if (mounted) setState(() => _reports = list);
    } catch (_) {
      // Backend might be offline; keep empty reports list without blocking launch.
    } finally {
      if (mounted) setState(() => _loadingReports = false);
    }
  }

  Future<void> _deleteReport(String reportId) async {
    try {
      await context
          .read<AppAuthProvider>()
          .aiApiService
          .deleteLabReport(reportId);
      await _loadReports();
    } catch (err) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
            content: Text(
                'Delete failed: ${err.toString().replaceFirst('Exception: ', '')}')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Advanced Communication Lab')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text(
            '8 specialized AI simulations, adaptive diagnostics, and real-time coaching labs for students and job seekers.',
            style: TextStyle(fontSize: 13, color: AppColors.textMuted),
          ),
          const SizedBox(height: 14),
          ..._labModules.map(
            (mod) => Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: ListTile(
                contentPadding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                leading: CircleAvatar(
                  backgroundColor:
                      AppColors.secondaryPurple.withValues(alpha: 0.12),
                  child: Icon(mod.icon, color: AppColors.secondaryPurple),
                ),
                title: Text(
                  mod.title,
                  style: const TextStyle(
                      fontWeight: FontWeight.w600, fontSize: 15),
                ),
                subtitle: Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(
                    mod.description,
                    style: const TextStyle(
                        fontSize: 12.5, color: AppColors.textMuted),
                  ),
                ),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => Navigator.of(context)
                    .push(smoothFadeSlideRoute(mod.builder())),
              ),
            ),
          ),
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Saved Lab Reports (${_reports.length})',
                    style: const TextStyle(
                        fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 10),
                  if (_loadingReports)
                    const Center(
                        child: Padding(
                            padding: EdgeInsets.all(12),
                            child: CircularProgressIndicator()))
                  else if (_reports.isEmpty)
                    const Text(
                      'Complete any Advanced Communication Lab session to review its saved report here.',
                      style:
                          TextStyle(fontSize: 13, color: AppColors.textMuted),
                    )
                  else
                    ..._reports.map((rep) {
                      final rid = (rep['reportId'] ?? '').toString();
                      final score =
                          ((rep['overallScore'] as num?)?.toDouble() ?? 0)
                              .round();
                      return ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(
                          (rep['title'] ?? 'Lab Session').toString(),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        subtitle: Text(
                            (rep['module'] ?? 'lab').toString().toUpperCase()),
                        trailing: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              '$score%',
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                color: AppColors.primaryNavy,
                              ),
                            ),
                            IconButton(
                              icon: const Icon(Icons.delete_outline,
                                  color: AppColors.errorRose),
                              onPressed:
                                  rid.isEmpty ? null : () => _deleteReport(rid),
                            ),
                          ],
                        ),
                      );
                    }),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
