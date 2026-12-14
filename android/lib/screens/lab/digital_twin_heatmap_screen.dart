import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/common_widgets.dart';

class DigitalTwinHeatmapScreen extends StatefulWidget {
  final bool showHeatmapFocus;
  const DigitalTwinHeatmapScreen({super.key, this.showHeatmapFocus = true});

  @override
  State<DigitalTwinHeatmapScreen> createState() =>
      _DigitalTwinHeatmapScreenState();
}

class _DigitalTwinHeatmapScreenState extends State<DigitalTwinHeatmapScreen> {
  Map<String, dynamic>? _data;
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
      final res = await context
          .read<AppAuthProvider>()
          .aiApiService
          .fetchDigitalTwin(refresh: refresh);
      if (mounted) setState(() => _data = res);
    } catch (err) {
      if (mounted)
        setState(() => _error = err.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Color _colorForStatus(String status) {
    switch (status) {
      case 'strong':
        return AppColors.successGreen;
      case 'developing':
        return AppColors.warningAmber;
      case 'needs_attention':
        return AppColors.errorRose;
      default:
        return AppColors.textMuted;
    }
  }

  @override
  Widget build(BuildContext context) {
    final heatmap = ((_data?['heatmap'] as List<dynamic>?) ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();

    return Scaffold(
      appBar: AppBar(
        title: Text(widget.showHeatmapFocus
            ? 'Communication Weakness Heatmap'
            : 'Personal Communication Digital Twin'),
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
                else if (_data != null) ...[
                  StatusBannerCard(
                      message: (_data!['privacy_note'] ?? '').toString()),
                  const SizedBox(height: 12),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Sessions Profiled: ${_data!['sessions_analyzed'] ?? 0} • Vocab: ${_data!['vocabulary_level'] ?? 'building'}',
                            style: const TextStyle(
                              fontWeight: FontWeight.bold,
                              color: AppColors.secondaryPurple,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text((_data!['personalized_coach_directive'] ?? '')
                              .toString()),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  GridView.count(
                    crossAxisCount: 2,
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    mainAxisSpacing: 10,
                    crossAxisSpacing: 10,
                    childAspectRatio: 1.45,
                    children: heatmap.map((cell) {
                      final status = (cell['status'] ?? 'no_data').toString();
                      final color = _colorForStatus(status);
                      return Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: color.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(14),
                          border:
                              Border.all(color: color.withValues(alpha: 0.45)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              cell['dimension'].toString(),
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.bold,
                                color: color,
                              ),
                            ),
                            Text(
                              status == 'no_data' ? '—' : '${cell['score']}%',
                              style: const TextStyle(
                                  fontSize: 22, fontWeight: FontWeight.bold),
                            ),
                            Text(
                              status.replaceAll('_', ' ').toUpperCase(),
                              style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w600,
                                  color: color),
                            ),
                          ],
                        ),
                      );
                    }).toList(),
                  ),
                ],
              ],
            ),
    );
  }
}
