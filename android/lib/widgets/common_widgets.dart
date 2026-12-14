import 'package:flutter/material.dart';
import '../core/theme/app_theme.dart';

Route<T> smoothFadeSlideRoute<T>(Widget page) {
  return PageRouteBuilder<T>(
    pageBuilder: (_, __, ___) => page,
    transitionsBuilder: (_, animation, __, child) {
      final curved =
          CurvedAnimation(parent: animation, curve: Curves.easeOutCubic);
      return FadeTransition(
        opacity: curved,
        child: SlideTransition(
          position:
              Tween<Offset>(begin: const Offset(0.04, 0), end: Offset.zero)
                  .animate(curved),
          child: child,
        ),
      );
    },
    transitionDuration: const Duration(milliseconds: 240),
  );
}

class StatusBannerCard extends StatelessWidget {
  final String message;
  final Color color;
  final IconData icon;

  const StatusBannerCard({
    super.key,
    required this.message,
    this.color = AppColors.warningAmber,
    this.icon = Icons.info_outline,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: color, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(
                  fontSize: 13, color: AppColors.textDark, height: 1.4),
            ),
          ),
        ],
      ),
    );
  }
}

class ScoreMetricCard extends StatelessWidget {
  final String label;
  final double? score;
  final Color accentColor;

  const ScoreMetricCard({
    super.key,
    required this.label,
    required this.score,
    this.accentColor = AppColors.primaryNavy,
  });

  @override
  Widget build(BuildContext context) {
    final value = score?.clamp(0, 100);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    label,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textMuted,
                    ),
                  ),
                ),
                Text(
                  value != null ? '${value.round()}%' : '—',
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    color: AppColors.textDark,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: LinearProgressIndicator(
                value: (value ?? 0) / 100,
                minHeight: 7,
                backgroundColor: const Color(0xFFE2E8F0),
                color: accentColor,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class LabReportCard extends StatelessWidget {
  final Map<String, dynamic> report;
  final String title;

  const LabReportCard({
    super.key,
    required this.report,
    this.title = 'AI Performance Report',
  });

  @override
  Widget build(BuildContext context) {
    final overall = (report['overall_score'] as num?)?.toDouble();
    final dimensionScores = (report['scores'] as Map<String, dynamic>?) ?? {};
    final strengths = ((report['strengths'] as List<dynamic>?) ?? [])
        .map((e) => e.toString())
        .toList();
    final weaknesses = ((report['weaknesses'] as List<dynamic>?) ?? [])
        .map((e) => e.toString())
        .toList();
    final improvements = ((report['improvements'] as List<dynamic>?) ??
            (report['recommendations'] as List<dynamic>?) ??
            [])
        .map((e) => e.toString())
        .toList();
    final suggestedAnswers =
        ((report['suggested_answers'] as List<dynamic>?) ?? [])
            .map((e) => e.toString())
            .toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (overall != null)
          ScoreMetricCard(
            label: title,
            score: overall,
            accentColor: AppColors.primaryNavy,
          ),
        if (dimensionScores.isNotEmpty) ...[
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: dimensionScores.entries.map((entry) {
              final val = (entry.value as num?)?.round();
              return Chip(
                label: Text(
                  '${entry.key.replaceAll('_', ' ')}: ${val ?? entry.value}%',
                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600),
                ),
              );
            }).toList(),
          ),
        ],
        const SizedBox(height: 8),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if ((report['summary'] ?? '').toString().isNotEmpty) ...[
                  Text(
                    report['summary'].toString(),
                    style: const TextStyle(fontSize: 13.5, height: 1.4),
                  ),
                  const SizedBox(height: 10),
                ],
                if (strengths.isNotEmpty) ...[
                  const Text('Strengths',
                      style: TextStyle(fontWeight: FontWeight.bold, color: AppColors.successGreen)),
                  const SizedBox(height: 4),
                  ...strengths.map((s) => Text('• $s')),
                  const SizedBox(height: 10),
                ],
                if (weaknesses.isNotEmpty) ...[
                  const Text('Areas to Improve',
                      style: TextStyle(fontWeight: FontWeight.bold, color: AppColors.warningAmber)),
                  const SizedBox(height: 4),
                  ...weaknesses.map((w) => Text('• $w')),
                  const SizedBox(height: 10),
                ],
                if (improvements.isNotEmpty) ...[
                  const Text('Suggestions',
                      style: TextStyle(fontWeight: FontWeight.bold, color: AppColors.primaryNavy)),
                  const SizedBox(height: 4),
                  ...improvements.map((i) => Text('• $i')),
                  const SizedBox(height: 10),
                ],
                if (suggestedAnswers.isNotEmpty) ...[
                  const Text('Stronger Sample Responses',
                      style: TextStyle(fontWeight: FontWeight.bold, color: AppColors.secondaryPurple)),
                  const SizedBox(height: 4),
                  ...suggestedAnswers.map((a) => Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Text('→ $a'),
                      )),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }
}
