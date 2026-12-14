import 'dart:async';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:record/record.dart';

class AudioRecorderService {
  final AudioRecorder _recorder = AudioRecorder();
  Timer? _timer;
  DateTime? _startedAt;
  double durationSeconds = 0;
  String? lastRecordedPath;

  Future<bool> ensureMicrophonePermission() async {
    final status = await Permission.microphone.request();
    return status.isGranted;
  }

  Future<void> startRecording(
      {required void Function(double seconds) onTick}) async {
    final granted = await ensureMicrophonePermission();
    if (!granted) {
      throw Exception(
          'Microphone permission is required to record your speech.');
    }

    final hasRecorderPerm = await _recorder.hasPermission();
    if (!hasRecorderPerm) {
      throw Exception('Audio recording permission was denied.');
    }

    final dir = await getTemporaryDirectory();
    final filePath =
        '${dir.path}/skillvox_${DateTime.now().millisecondsSinceEpoch}.m4a';

    await _recorder.start(
      const RecordConfig(
          encoder: AudioEncoder.aacLc, bitRate: 128000, sampleRate: 16000),
      path: filePath,
    );

    _startedAt = DateTime.now();
    durationSeconds = 0;
    lastRecordedPath = null;

    _timer?.cancel();
    _timer = Timer.periodic(const Duration(milliseconds: 250), (_) {
      if (_startedAt != null) {
        durationSeconds =
            DateTime.now().difference(_startedAt!).inMilliseconds / 1000.0;
        onTick(durationSeconds);
      }
    });
  }

  Future<String?> stopRecording() async {
    _timer?.cancel();
    if (_startedAt != null) {
      final elapsed =
          DateTime.now().difference(_startedAt!).inMilliseconds / 1000.0;
      durationSeconds =
          elapsed < 0.5 ? 0.5 : double.parse(elapsed.toStringAsFixed(1));
    }
    lastRecordedPath = await _recorder.stop();
    return lastRecordedPath;
  }

  Future<void> dispose() async {
    _timer?.cancel();
    await _recorder.dispose();
  }
}
