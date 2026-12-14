import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/common_widgets.dart';

class ComparisonScreen extends StatefulWidget {
  const ComparisonScreen({super.key});

  @override
  State<ComparisonScreen> createState() => _ComparisonScreenState();
}

class _ComparisonScreenState extends State<ComparisonScreen> {
  Map<String, dynamic>? _data;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load(false);
  }

  Future<void> _load(bool saveSnapshot) async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .fetchComparison(saveSnapshot: saveSnapshot);
      if (mounted) setState(() => _data = res);
    } catch (err) {
      if (mounted)
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final deltas = ((_data?['metric_deltas'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Before-and-After Comparison'),
        actions: [
          IconButton(
            icon: const Icon(Icons.save_alt),
            tooltip: 'Save Comparison Snapshot',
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
                else if (_data != null && _data!['has_enough_sessions'] != true)
                  StatusBannerCard(
                      message: (_data!['summary'] ?? '').toString())
                else if (_data != null) ...[
                  if (deltas.isNotEmpty)
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: SizedBox(
                          height: 200,
                          child: BarChart(
                            BarChartData(
                              borderData: FlBorderData(show: false),
                              titlesData: const FlTitlesData(
                                topTitles: AxisTitles(
                                    sideTitles: SideTitles(showTitles: false)),
                                rightTitles: AxisTitles(
                                    sideTitles: SideTitles(showTitles: false)),
                              ),
                              barGroups:
                                  List.generate(deltas.take(4).length, (i) {
                                final d = deltas[i];
                                return BarChartGroupData(
                                  x: i,
                                  barRods: [
                                    BarChartRodData(
                                      toY: (d['previous_value'] as num)
                                          .toDouble(),
                                      color: Colors.grey,
                                      width: 10,
                                    ),
                                    BarChartRodData(
                                      toY: (d['current_value'] as num)
                                          .toDouble(),
                                      color: AppColors.secondaryPurple,
                                      width: 10,
                                    ),
                                  ],
                                );
                              }),
                            ),
                          ),
                        ),
                      ),
                    ),
                  const SizedBox(height: 12),
                  ...deltas.map((d) {
                    final improved = d['improved'] == true;
                    return Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        title: Text(d['metric'].toString()),
                        subtitle: Text(
                            '${d['previous_value']} -> ${d['current_value']}'),
                        trailing: Text(
                          d['improvement_percent'] != null
                              ? '${d['improvement_percent']}%'
                              : '${d['delta']}',
                          style: TextStyle(
                            fontWeight: FontWeight.bold,
                            color: improved
                                ? AppColors.successGreen
                                : AppColors.warningAmber,
                          ),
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
