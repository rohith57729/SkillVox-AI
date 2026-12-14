import 'dart:async';
import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:record/record.dart';

class LiveRecordingService {
  static const int sampleRate = 16000;
  static const int numChannels = 1;
  static const int bitsPerSample = 16;
  static const int waveformBarCount = 24;

  final AudioRecorder _recorder = AudioRecorder();
  StreamSubscription<Uint8List>? _streamSub;
  Timer? _clockTimer;

  final BytesBuilder _allPcm = BytesBuilder(copy: false);
  final BytesBuilder _liveChunkPcm = BytesBuilder(copy: false);

  final List<double> _waveform =
      List<double>.filled(waveformBarCount, 0.08, growable: true);

  bool _isRecording = false;
  bool _isPaused = false;
  double _durationSeconds = 0.0;
  int _accumulatedMs = 0;
  DateTime? _segmentStart;
  String? _lastWavPath;

  bool get isRecording => _isRecording;
  bool get isPaused => _isPaused;
  double get durationSeconds => _durationSeconds;
  String? get lastWavPath => _lastWavPath;
  List<double> get waveformLevels => List.unmodifiable(_waveform);

  Future<void> start({
    required void Function() onUpdate,
    required void Function(String error) onError,
  }) async {
    final micStatus = await Permission.microphone.request();
    if (!micStatus.isGranted) {
      throw Exception(
          'Microphone permission is required for live voice recording.');
    }

    final hasPerm = await _recorder.hasPermission();
    if (!hasPerm) {
      throw Exception('Audio recording permission was denied.');
    }

    _allPcm.clear();
    _liveChunkPcm.clear();
    _waveform.fillRange(0, _waveform.length, 0.08);
    _accumulatedMs = 0;
    _durationSeconds = 0.0;
    _lastWavPath = null;
    _isPaused = false;
    _isRecording = true;
    _segmentStart = DateTime.now();

    final stream = await _recorder.startStream(
      const RecordConfig(
        encoder: AudioEncoder.pcm16bits,
        sampleRate: sampleRate,
        numChannels: numChannels,
      ),
    );

    _streamSub?.cancel();
    _streamSub = stream.listen(
      (chunk) {
        if (!_isRecording || _isPaused || chunk.isEmpty) return;
        _allPcm.add(chunk);
        _liveChunkPcm.add(chunk);

        final amp = _computeNormalizedRms(chunk);
        _waveform.removeAt(0);
        _waveform.add(amp);
      },
      onError: (Object err) {
        _isRecording = false;
        _isPaused = false;
        _clockTimer?.cancel();
        onError('Recording stream interrupted: $err');
      },
    );

    _clockTimer?.cancel();
    _clockTimer = Timer.periodic(const Duration(milliseconds: 120), (_) {
      if (!_isRecording) return;
      if (!_isPaused && _segmentStart != null) {
        final activeMs =
            _accumulatedMs + DateTime.now().difference(_segmentStart!).inMilliseconds;
        _durationSeconds =
            double.parse((activeMs / 1000.0).toStringAsFixed(1));
      }
      onUpdate();
    });
  }

  Future<void> pause() async {
    if (!_isRecording || _isPaused) return;
    if (_segmentStart != null) {
      _accumulatedMs += DateTime.now().difference(_segmentStart!).inMilliseconds;
    }
    _isPaused = true;
    _waveform.fillRange(0, _waveform.length, 0.08);
    try {
      await _recorder.pause();
    } catch (_) {
      // Fallback safely: incoming stream frames are ignored while _isPaused is true.
    }
  }

  Future<void> resume() async {
    if (!_isRecording || !_isPaused) return;
    _segmentStart = DateTime.now();
    _isPaused = false;
    try {
      await _recorder.resume();
    } catch (_) {
      // Fallback safely.
    }
  }

  /// Writes accumulated live PCM chunk to a temporary WAV file for real-time backend STT.
  Future<String?> popLiveChunkWavFile() async {
    if (_liveChunkPcm.length < sampleRate) {
      // Less than ~0.5s of audio buffered
      return null;
    }
    final pcmBytes = _liveChunkPcm.takeBytes();
    final wavBytes = _wrapPcmAsWav(pcmBytes);
    final dir = await getTemporaryDirectory();
    final path =
        '${dir.path}/skillvox_chunk_${DateTime.now().millisecondsSinceEpoch}.wav';
    await File(path).writeAsBytes(wavBytes, flush: true);
    return path;
  }

  Future<String?> stop() async {
    if (!_isRecording) return _lastWavPath;
    if (!_isPaused && _segmentStart != null) {
      _accumulatedMs += DateTime.now().difference(_segmentStart!).inMilliseconds;
    }
    _durationSeconds = math.max(
      0.5,
      double.parse((_accumulatedMs / 1000.0).toStringAsFixed(1)),
    );
    _isRecording = false;
    _isPaused = false;
    _clockTimer?.cancel();
    await _streamSub?.cancel();
    _streamSub = null;
    try {
      await _recorder.stop();
    } catch (_) {}

    _waveform.fillRange(0, _waveform.length, 0.08);
    final pcmBytes = _allPcm.takeBytes();
    _liveChunkPcm.clear();
    if (pcmBytes.isEmpty) {
      return null;
    }

    final dir = await getTemporaryDirectory();
    final path =
        '${dir.path}/skillvox_live_${DateTime.now().millisecondsSinceEpoch}.wav';
    await File(path).writeAsBytes(_wrapPcmAsWav(pcmBytes), flush: true);
    _lastWavPath = path;
    return path;
  }

  void reset() {
    _allPcm.clear();
    _liveChunkPcm.clear();
    _waveform.fillRange(0, _waveform.length, 0.08);
    _durationSeconds = 0.0;
    _accumulatedMs = 0;
    _lastWavPath = null;
    _isPaused = false;
    _isRecording = false;
  }

  double _computeNormalizedRms(Uint8List bytes) {
    final sampleCount = bytes.length ~/ 2;
    if (sampleCount == 0) return 0.08;
    final data = ByteData.sublistView(bytes);
    double sumSq = 0;
    for (var i = 0; i < sampleCount * 2; i += 2) {
      final sample = data.getInt16(i, Endian.little);
      sumSq += sample * sample;
    }
    final rms = math.sqrt(sumSq / sampleCount) / 32768.0;
    return math.max(0.08, math.min(1.0, rms * 4.5));
  }

  Uint8List _wrapPcmAsWav(Uint8List pcmBytes) {
    final byteRate = sampleRate * numChannels * (bitsPerSample ~/ 8);
    final blockAlign = numChannels * (bitsPerSample ~/ 8);
    final totalDataLen = pcmBytes.length;
    final header = ByteData(44);

    // RIFF header
    header.setUint8(0, 0x52); // R
    header.setUint8(1, 0x49); // I
    header.setUint8(2, 0x46); // F
    header.setUint8(3, 0x46); // F
    header.setUint32(4, 36 + totalDataLen, Endian.little);
    header.setUint8(8, 0x57); // W
    header.setUint8(9, 0x41); // A
    header.setUint8(10, 0x56); // V
    header.setUint8(11, 0x45); // E

    // fmt chunk
    header.setUint8(12, 0x66); // f
    header.setUint8(13, 0x6D); // m
    header.setUint8(14, 0x74); // t
    header.setUint8(15, 0x20); // space
    header.setUint32(16, 16, Endian.little);
    header.setUint16(20, 1, Endian.little); // PCM
    header.setUint16(22, numChannels, Endian.little);
    header.setUint32(24, sampleRate, Endian.little);
    header.setUint32(28, byteRate, Endian.little);
    header.setUint16(32, blockAlign, Endian.little);
    header.setUint16(34, bitsPerSample, Endian.little);

    // data chunk
    header.setUint8(36, 0x64); // d
    header.setUint8(37, 0x61); // a
    header.setUint8(38, 0x74); // t
    header.setUint8(39, 0x61); // a
    header.setUint32(40, totalDataLen, Endian.little);

    final out = Uint8List(44 + totalDataLen);
    out.setRange(0, 44, header.buffer.asUint8List());
    out.setRange(44, 44 + totalDataLen, pcmBytes);
    return out;
  }

  Future<void> dispose() async {
    _clockTimer?.cancel();
    await _streamSub?.cancel();
    await _recorder.dispose();
  }
}
