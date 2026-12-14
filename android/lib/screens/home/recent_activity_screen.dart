import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../models/app_models.dart';
import '../../providers/auth_provider.dart';

class RecentActivityScreen extends StatefulWidget {
  const RecentActivityScreen({super.key});

  @override
  State<RecentActivityScreen> createState() => _RecentActivityScreenState();
}

class _RecentActivityScreenState extends State<RecentActivityScreen> {
  String _filter = 'all';

  static const List<({String id, String label})> _filters = [
    (id: 'all', label: 'All'),
    (id: 'communication', label: 'Communication'),
    (id: 'live_recording', label: 'Live Recording'),
    (id: 'grammar', label: 'Grammar'),
    (id: 'interview', label: 'Interview'),
  ];

  void _showSessionDetail(PracticeSessionModel session) {
    final score = session.overallScore ?? session.grammarScore;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.55,
        maxChildSize: 0.85,
        builder: (_, controller) => ListView(
          controller: controller,
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 28),
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: AppColors.borderLight,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Chip(
                  label: Text(
                    session.type.toUpperCase(),
                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
                  ),
                ),
                const Spacer(),
                if (score != null)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: AppColors.primaryNavy.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Text(
                      '${score.round()}%',
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        color: AppColors.primaryNavy,
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 10),
            Text(
              session.question.isNotEmpty ? session.question : 'Practice Session',
              style: const TextStyle(
                fontSize: 16.5,
                fontWeight: FontWeight.bold,
                color: AppColors.textDark,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              session.createdAt.toLocal().toString().split('.').first,
              style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
            ),
            const SizedBox(height: 14),
            const Text(
              'Response / Transcript',
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppColors.backgroundLight,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: Text(
                session.transcribedText.isNotEmpty
                    ? session.transcribedText
                    : 'No transcript recorded for this session.',
                style: const TextStyle(fontSize: 13.5, height: 1.5),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AppAuthProvider>();
    final sessions = _filter == 'all'
        ? auth.recentSessions
        : auth.recentSessions
            .where((s) => s.type.toLowerCase().contains(_filter))
            .toList();

    return Scaffold(
      appBar: AppBar(title: const Text('Recent Activity')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: _filters.map((f) {
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: FilterChip(
                    label: Text(f.label),
                    selected: _filter == f.id,
                    onSelected: (_) => setState(() => _filter = f.id),
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 12),
          if (sessions.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(20),
                child: Column(
                  children: [
                    Icon(Icons.history, size: 36, color: AppColors.textMuted),
                    SizedBox(height: 10),
                    Text(
                      'No activity recorded for this filter yet.',
                      style: TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
                    ),
                    SizedBox(height: 4),
                    Text(
                      'Complete a Live Voice Recording, Speaking Practice, Interview, or Grammar session to see it here.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 12.5, color: AppColors.textMuted),
                    ),
                  ],
                ),
              ),
            )
          else
            ...sessions.map((s) {
              final score = s.overallScore ?? s.grammarScore;
              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Card(
                  child: ListTile(
                    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                    leading: CircleAvatar(
                      backgroundColor: AppColors.primaryNavy.withValues(alpha: 0.08),
                      child: const Icon(Icons.history, color: AppColors.primaryNavy, size: 20),
                    ),
                    title: Text(
                      s.question.isNotEmpty ? s.question : 'Practice Session',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5),
                    ),
                    subtitle: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const SizedBox(height: 2),
                        Text(
                          '${s.type.toUpperCase()} • ${s.createdAt.toLocal().toString().split('.').first}',
                          style: const TextStyle(fontSize: 11.5, color: AppColors.textMuted),
                        ),
                        if (s.transcribedText.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text(
                            s.transcribedText,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 12.5, color: AppColors.textDark),
                          ),
                        ],
                      ],
                    ),
                    trailing: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: AppColors.primaryNavy.withValues(alpha: 0.08),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        score != null ? '${score.round()}%' : 'Saved',
                        style: const TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 12.5,
                          color: AppColors.primaryNavy,
                        ),
                      ),
                    ),
                    onTap: () => _showSessionDetail(s),
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }
}
