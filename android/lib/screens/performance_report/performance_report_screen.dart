import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/common_widgets.dart';

class PerformanceReportScreen extends StatefulWidget {
  const PerformanceReportScreen({super.key});

  @override
  State<PerformanceReportScreen> createState() =>
      _PerformanceReportScreenState();
}

class _PerformanceReportScreenState extends State<PerformanceReportScreen> {
  String _range = 'weekly';

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AppAuthProvider>();
    final progress = auth.progress;
    final days = _range == 'weekly' ? 7 : 30;
    final cutoff = DateTime.now().subtract(Duration(days: days));
    final filteredSessions =
        auth.recentSessions.where((s) => s.createdAt.isAfter(cutoff)).toList();

    final trendSessions = filteredSessions.reversed.toList();
    final overallSpots = <FlSpot>[];
    final grammarSpots = <FlSpot>[];
    for (var i = 0; i < trendSessions.length; i++) {
      final s = trendSessions[i];
      final overall =
          (s.overallScore ?? s.grammarScore ?? 0).clamp(0, 100).toDouble();
      final grammar = (s.grammarScore ?? overall).clamp(0, 100).toDouble();
      overallSpots.add(FlSpot(i.toDouble(), overall));
      grammarSpots.add(FlSpot(i.toDouble(), grammar));
    }

    final chartGroups = [
      _barData(0, progress.grammarScore, AppColors.primaryNavy),
      _barData(1, progress.fluencyScore, AppColors.secondaryPurple),
      _barData(2, progress.vocabularyScore, AppColors.accentSky),
      _barData(3, progress.clarityScore, AppColors.successGreen),
    ];

    return Scaffold(
      appBar: AppBar(title: const Text('Progress Report')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text(
            'Communication score history, speaking & grammar analytics, and practice logs.',
            style: TextStyle(fontSize: 13, color: AppColors.textMuted),
          ),
          const SizedBox(height: 12),
          SegmentedButton<String>(
            segments: const [
              ButtonSegment(value: 'weekly', label: Text('Weekly')),
              ButtonSegment(value: 'monthly', label: Text('Monthly')),
            ],
            selected: {_range},
            onSelectionChanged: (sel) => setState(() => _range = sel.first),
          ),
          const SizedBox(height: 14),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.55,
            children: [
              ScoreMetricCard(
                label: 'Overall Score',
                score: progress.overallScore,
                accentColor: AppColors.primaryNavy,
              ),
              ScoreMetricCard(
                label: 'Speaking Fluency',
                score: progress.fluencyScore,
                accentColor: AppColors.secondaryPurple,
              ),
              ScoreMetricCard(
                label: 'Grammar Score',
                score: progress.grammarScore,
                accentColor: AppColors.accentSky,
              ),
              ScoreMetricCard(
                label: 'Vocabulary Score',
                score: progress.vocabularyScore,
                accentColor: AppColors.successGreen,
              ),
            ],
          ),
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Score History (${_range == 'weekly' ? 'Last 7 Days' : 'Last 30 Days'})',
                    style: const TextStyle(
                        fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 16),
                  if (trendSessions.isEmpty)
                    Container(
                      height: 150,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: AppColors.backgroundLight,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        'No sessions recorded in this $_range window yet.',
                        style: const TextStyle(color: AppColors.textMuted),
                      ),
                    )
                  else
                    SizedBox(
                      height: 190,
                      child: LineChart(
                        LineChartData(
                          minY: 0,
                          maxY: 100,
                          borderData: FlBorderData(show: false),
                          gridData: const FlGridData(show: true),
                          titlesData: const FlTitlesData(
                            topTitles: AxisTitles(
                                sideTitles: SideTitles(showTitles: false)),
                            rightTitles: AxisTitles(
                                sideTitles: SideTitles(showTitles: false)),
                          ),
                          lineBarsData: [
                            LineChartBarData(
                              spots: overallSpots,
                              isCurved: true,
                              color: AppColors.primaryNavy,
                              barWidth: 3,
                            ),
                            LineChartBarData(
                              spots: grammarSpots,
                              isCurved: true,
                              color: AppColors.secondaryPurple,
                              barWidth: 2,
                            ),
                          ],
                        ),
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
                  const Text(
                    'Skill Breakdown',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 18),
                  SizedBox(
                    height: 200,
                    child: BarChart(
                      BarChartData(
                        maxY: 100,
                        borderData: FlBorderData(show: false),
                        gridData: const FlGridData(show: true),
                        titlesData: FlTitlesData(
                          topTitles: const AxisTitles(
                              sideTitles: SideTitles(showTitles: false)),
                          rightTitles: const AxisTitles(
                              sideTitles: SideTitles(showTitles: false)),
                          bottomTitles: AxisTitles(
                            sideTitles: SideTitles(
                              showTitles: true,
                              getTitlesWidget: (val, _) {
                                const labels = [
                                  'Grammar',
                                  'Fluency',
                                  'Vocab',
                                  'Clarity'
                                ];
                                final i = val.toInt();
                                if (i < 0 || i >= labels.length)
                                  return const SizedBox.shrink();
                                return Padding(
                                  padding: const EdgeInsets.only(top: 6),
                                  child: Text(labels[i],
                                      style: const TextStyle(fontSize: 11)),
                                );
                              },
                            ),
                          ),
                        ),
                        barGroups: chartGroups,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            'Practice History (${filteredSessions.length}) & Mock Interviews (${auth.interviewCount})',
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          if (filteredSessions.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(20),
                child: Text(
                  'Complete speaking, grammar, or mock interview exercises to build your report.',
                  style: TextStyle(color: AppColors.textMuted),
                ),
              ),
            )
          else
            ...filteredSessions.map(
              (s) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(s.question,
                      maxLines: 1, overflow: TextOverflow.ellipsis),
                  subtitle: Text(
                    '${s.type.toUpperCase()} • ${s.createdAt.toLocal().toString().split(".").first}',
                  ),
                  trailing: Text(
                    '${(s.overallScore ?? s.grammarScore ?? 0).round()}%',
                    style: const TextStyle(
                      fontWeight: FontWeight.bold,
                      color: AppColors.primaryNavy,
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  BarChartGroupData _barData(int x, double y, Color color) {
    return BarChartGroupData(
      x: x,
      barRods: [
        BarChartRodData(
          toY: y.clamp(0, 100),
          width: 24,
          color: color,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(6)),
        ),
      ],
    );
  }
}
