import { useCallback, useEffect, useRef, useState } from "react";

const WAVEFORM_BARS = 28;
const IDLE_LEVELS = Array.from({ length: WAVEFORM_BARS }, () => 0.08);

interface AudioRecorderState {
  isRecording: boolean;
  isPaused: boolean;
  durationSeconds: number;
  audioBlob: Blob | null;
  audioUrl: string | null;
  waveformLevels: number[];
  error: string | null;
  startRecording: () => Promise<void>;
  pauseRecording: () => void;
  resumeRecording: () => void;
  stopRecording: () => void;
  resetRecording: () => void;
}

export function useAudioRecorder(): AudioRecorderState {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [waveformLevels, setWaveformLevels] = useState<number[]>(IDLE_LEVELS);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const waveTimerRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const segmentStartRef = useRef<number>(0);
  const isPausedRef = useRef<boolean>(false);

  const stopTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (waveTimerRef.current !== null) {
      window.clearInterval(waveTimerRef.current);
      waveTimerRef.current = null;
    }
  }, []);

  const cleanupMedia = useCallback(() => {
    stopTimers();
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setWaveformLevels(IDLE_LEVELS);
  }, [stopTimers]);

  useEffect(() => {
    return () => {
      cleanupMedia();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl, cleanupMedia]);

  const startRecording = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Microphone recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      accumulatedMsRef.current = 0;
      segmentStartRef.current = Date.now();
      isPausedRef.current = false;

      // Setup live Web Audio AnalyserNode for waveform visualization
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          src.connect(analyser);
          audioContextRef.current = ctx;
          analyserRef.current = analyser;
        }
      } catch {
        // Non-fatal: recording still succeeds even if AudioContext visualization fails.
      }

      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        setError("Recording was interrupted unexpectedly. Please try again.");
        setIsRecording(false);
        setIsPaused(false);
        cleanupMedia();
      };

      stream.getAudioTracks().forEach((track) => {
        track.onended = () => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
            mediaRecorderRef.current.stop();
          }
          setIsRecording(false);
          setIsPaused(false);
          setError("Microphone stream ended unexpectedly.");
        };
      });

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        setAudioBlob(blob);
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        cleanupMedia();
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setDurationSeconds(0);
      setAudioBlob(null);
      setIsPaused(false);
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        if (isPausedRef.current) return;
        const activeMs = accumulatedMsRef.current + (Date.now() - segmentStartRef.current);
        setDurationSeconds(Math.round((activeMs / 1000) * 10) / 10);
      }, 150);

      waveTimerRef.current = window.setInterval(() => {
        if (isPausedRef.current || !analyserRef.current) {
          setWaveformLevels(IDLE_LEVELS);
          return;
        }
        const analyser = analyserRef.current;
        const bins = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(bins);
        const step = Math.max(1, Math.floor(bins.length / WAVEFORM_BARS));
        const nextLevels = Array.from({ length: WAVEFORM_BARS }, (_, i) => {
          const val = bins[Math.min(bins.length - 1, i * step)] || 0;
          return Math.max(0.08, Math.min(1, val / 210));
        });
        setWaveformLevels(nextLevels);
      }, 75);
    } catch (err) {
      cleanupMedia();
      setIsRecording(false);
      setIsPaused(false);
      setError(
        err instanceof Error
          ? `Microphone permission denied or unavailable: ${err.message}`
          : "Unable to access microphone."
      );
    }
  }, [cleanupMedia]);

  const pauseRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state !== "recording") return;
    accumulatedMsRef.current += Date.now() - segmentStartRef.current;
    isPausedRef.current = true;
    recorder.pause();
    setIsPaused(true);
    setWaveformLevels(IDLE_LEVELS);
  }, []);

  const resumeRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state !== "paused") return;
    segmentStartRef.current = Date.now();
    isPausedRef.current = false;
    recorder.resume();
    setIsPaused(false);
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      const totalMs = isPausedRef.current
        ? accumulatedMsRef.current
        : accumulatedMsRef.current + (Date.now() - segmentStartRef.current);
      setDurationSeconds(Math.max(0.5, Math.round((totalMs / 1000) * 10) / 10));
      mediaRecorderRef.current.stop();
    }
    isPausedRef.current = false;
    setIsPaused(false);
    setIsRecording(false);
  }, []);

  const resetRecording = useCallback(() => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    accumulatedMsRef.current = 0;
    isPausedRef.current = false;
    setIsPaused(false);
    setAudioBlob(null);
    setAudioUrl(null);
    setDurationSeconds(0);
    setWaveformLevels(IDLE_LEVELS);
    setError(null);
  }, [audioUrl]);

  return {
    isRecording,
    isPaused,
    durationSeconds,
    audioBlob,
    audioUrl,
    waveformLevels,
    error,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    resetRecording,
  };
}
