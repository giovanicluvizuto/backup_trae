import { useState, useEffect, useRef, useCallback } from "react";

interface VADOptions {
  onSpeechStart?: () => void;
  onSpeechEnd?: (audioBlob: Blob) => void;
  onVolumeChange?: (volume: number) => void;
  onError?: (error: string) => void;
  
  // VAD Configuration
  silenceThreshold?: number; // Volume threshold below which is considered silence
  silenceDuration?: number; // How long silence must last to trigger speech end (ms)
  minSpeechDuration?: number; // Minimum speech duration to be considered valid (ms)
  maxSpeechDuration?: number; // Maximum recording duration (ms)
  
  // Audio Config
  sampleRate?: number;
  fftSize?: number;
}

interface VADState {
  isListening: boolean;
  isRecording: boolean;
  isSpeaking: boolean;
  volume: number;
  speechDuration: number;
  silenceDuration: number;
}

export function useVAD(options: VADOptions = {}) {
  // Configuration with defaults - CORREÇÃO ANDROID: Threshold mais sensível baseado nos testes
  const config = {
    silenceThreshold: options.silenceThreshold ?? 5, // REDUZIDO de 15 para 5 - mais sensível para Android
    silenceDuration: options.silenceDuration ?? 1500, // 1.5s of silence to end
    minSpeechDuration: options.minSpeechDuration ?? 800, // Min 0.8s of speech
    maxSpeechDuration: options.maxSpeechDuration ?? 30000, // Max 30s recording
    sampleRate: options.sampleRate ?? 48000,
    fftSize: options.fftSize ?? 2048 // AUMENTADO de 512 para 2048 - configuração que funcionou nos testes
  };

  // State
  const [state, setState] = useState<VADState>({
    isListening: false,
    isRecording: false,
    isSpeaking: false,
    volume: 0,
    speechDuration: 0,
    silenceDuration: 0
  });

  // Refs
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  
  // Timing refs
  const speechStartTimeRef = useRef<number | null>(null);
  const lastVoiceTimeRef = useRef<number>(0);
  const silenceStartTimeRef = useRef<number | null>(null);
  const recordingStartTimeRef = useRef<number | null>(null);

  // 🎤 Initialize audio stream with VAD analysis
  const initializeAudioStream = useCallback(async (): Promise<boolean> => {
    console.log('🎤 VAD: Initializing audio stream...');
    
    try {
      // Request microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: config.sampleRate,
          channelCount: 1
        }
      });

      mediaStreamRef.current = stream;

      // Create audio context for analysis
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const audioContext = new AudioContextClass();
      audioContextRef.current = audioContext;

      // Create analyser node - CORREÇÃO ANDROID: Configurações ultra-sensíveis
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = config.fftSize;
      analyser.minDecibels = -100; // Ultra-sensível - configuração que funcionou nos testes
      analyser.maxDecibels = 0;
      analyser.smoothingTimeConstant = 0; // ALTERADO de 0.3 para 0 - sem suavização para máxima sensibilidade
      analyserRef.current = analyser;
      
      console.log("✅ [VAD ANDROID FIX] Analyser configurado com configurações ultra-sensíveis:", {
        fftSize: analyser.fftSize,
        minDecibels: analyser.minDecibels,
        maxDecibels: analyser.maxDecibels,
        smoothingTimeConstant: analyser.smoothingTimeConstant,
        silenceThreshold: config.silenceThreshold
      });

      // Connect microphone to analyser
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      console.log('✅ VAD: Audio stream initialized successfully');
      return true;

    } catch (error) {
      console.error('❌ VAD: Failed to initialize audio stream:', error);
      options.onError?.('Failed to access microphone');
      return false;
    }
  }, [config, options]);

  // 📊 Analyze audio volume and detect voice activity
  const analyzeAudio = useCallback(() => {
    if (!analyserRef.current) return;

    const analyser = analyserRef.current;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(dataArray);

    // Calculate RMS (Root Mean Square) for better voice detection
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i] * dataArray[i];
    }
    const rms = Math.sqrt(sum / dataArray.length);
    const volume = Math.round(rms);

    const currentTime = Date.now();
    const isVoiceDetected = volume > config.silenceThreshold;

    // Update state
    setState(prev => ({ ...prev, volume }));
    options.onVolumeChange?.(volume);

    // Voice activity logic
    if (isVoiceDetected) {
      lastVoiceTimeRef.current = currentTime;
      
      // Start speech if not already speaking
      if (!state.isSpeaking) {
        console.log('🗣️ VAD: Speech detected, starting recording...');
        speechStartTimeRef.current = currentTime;
        silenceStartTimeRef.current = null;
        
        setState(prev => ({ 
          ...prev, 
          isSpeaking: true, 
          speechDuration: 0,
          silenceDuration: 0 
        }));
        
        startRecording();
        options.onSpeechStart?.();
      } else {
        // Update speech duration
        const speechDuration = speechStartTimeRef.current ? currentTime - speechStartTimeRef.current : 0;
        setState(prev => ({ ...prev, speechDuration, silenceDuration: 0 }));
      }
    } else {
      // Silence detected
      if (state.isSpeaking) {
        if (!silenceStartTimeRef.current) {
          silenceStartTimeRef.current = currentTime;
        }
        
        const silenceDuration = currentTime - silenceStartTimeRef.current;
        const speechDuration = speechStartTimeRef.current ? currentTime - speechStartTimeRef.current : 0;
        
        setState(prev => ({ ...prev, silenceDuration }));
        
        // Check if silence duration exceeds threshold
        if (silenceDuration >= config.silenceDuration) {
          // Check if we had enough speech before ending
          if (speechDuration >= config.minSpeechDuration) {
            console.log(`✅ VAD: Speech ended after ${speechDuration}ms (silence: ${silenceDuration}ms)`);
            endSpeech();
          } else {
            console.log(`⚠️ VAD: Speech too short (${speechDuration}ms), ignoring...`);
            cancelRecording();
          }
        }
      }
    }

    // Auto-stop if recording too long
    if (state.isRecording && recordingStartTimeRef.current) {
      const recordingDuration = currentTime - recordingStartTimeRef.current;
      if (recordingDuration >= config.maxSpeechDuration) {
        console.log(`⏰ VAD: Maximum recording duration reached (${recordingDuration}ms)`);
        endSpeech();
      }
    }

    // Continue analysis
    animationFrameRef.current = requestAnimationFrame(analyzeAudio);
  }, [state, config, options]);

  // 🎙️ Start recording audio with iOS fallback
  const startRecording = useCallback(() => {
    if (!mediaStreamRef.current || state.isRecording) return;

    try {
      // Check iOS compatibility
      const isIOSafari = /iPad|iPhone|iPod/.test(navigator.userAgent) && !/(CriOS|FxiOS|OPiOS|mercury)/.test(navigator.userAgent);
      
      if (isIOSafari || !MediaRecorder || !MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        console.log('📱 iOS detected or MediaRecorder unsupported - using alternative recording');
        
        // For iOS: We'll mark as recording but skip MediaRecorder
        // Audio processing will fallback to Web Speech API directly
        setState(prev => ({ ...prev, isRecording: true }));
        recordingStartTimeRef.current = Date.now();
        console.log('🔴 VAD: iOS fallback recording started (Web Speech API will handle STT)');
        return;
      }

      // Standard MediaRecorder path
      const mediaRecorder = new MediaRecorder(mediaStreamRef.current, {
        mimeType: 'audio/webm;codecs=opus'
      });
      
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      recordingStartTimeRef.current = Date.now();

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start();
      setState(prev => ({ ...prev, isRecording: true }));
      
      console.log('🔴 VAD: Standard recording started');
    } catch (error) {
      console.error('❌ VAD: Failed to start recording:', error);
      // Fallback to iOS mode
      setState(prev => ({ ...prev, isRecording: true }));
      recordingStartTimeRef.current = Date.now();
      console.log('🔄 VAD: Fallback to iOS mode due to MediaRecorder error');
    }
  }, [state, options]);

  // ✅ End speech and process audio with iOS handling
  const endSpeech = useCallback(() => {
    if (!state.isRecording) return;

    console.log('🛑 VAD: Ending speech and processing audio...');
    
    // Check if we have MediaRecorder (not iOS fallback mode)
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      
      // Process recorded audio when available
      mediaRecorderRef.current.onstop = () => {
        if (audioChunksRef.current.length > 0) {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          console.log(`📤 VAD: Speech processed, audio size: ${audioBlob.size} bytes`);
          options.onSpeechEnd?.(audioBlob);
        } else {
          console.log('⚠️ No audio chunks recorded');
        }
        audioChunksRef.current = [];
      };
    } else {
      // iOS fallback mode - create empty blob (STT will use Web Speech API)
      console.log('📱 VAD: iOS mode - creating empty blob for Web Speech API processing');
      const emptyBlob = new Blob([], { type: 'audio/webm' });
      setTimeout(() => {
        options.onSpeechEnd?.(emptyBlob);
      }, 100);
    }
    
    // Reset state
    setState(prev => ({
      ...prev,
      isSpeaking: false,
      isRecording: false,
      speechDuration: 0,
      silenceDuration: 0
    }));
    
    speechStartTimeRef.current = null;
    silenceStartTimeRef.current = null;
    recordingStartTimeRef.current = null;
  }, [state, options]);

  // ❌ Cancel recording (speech too short)
  const cancelRecording = useCallback(() => {
    if (!mediaRecorderRef.current) return;

    console.log('❌ VAD: Canceling recording (too short)');
    
    mediaRecorderRef.current.stop();
    audioChunksRef.current = [];
    
    setState(prev => ({
      ...prev,
      isSpeaking: false,
      isRecording: false,
      speechDuration: 0,
      silenceDuration: 0
    }));
    
    speechStartTimeRef.current = null;
    silenceStartTimeRef.current = null;
    recordingStartTimeRef.current = null;
  }, []);

  // 🎧 Start VAD listening
  const startListening = useCallback(async (): Promise<boolean> => {
    if (state.isListening) {
      console.log('⚠️ VAD: Already listening');
      return true;
    }

    console.log('🎧 VAD: Starting continuous listening...');
    
    const initialized = await initializeAudioStream();
    if (!initialized) {
      return false;
    }

    setState(prev => ({ ...prev, isListening: true }));
    
    // Start audio analysis loop
    analyzeAudio();
    
    console.log('✅ VAD: Continuous listening started');
    return true;
  }, [state, initializeAudioStream, analyzeAudio]);

  // 🛑 Stop VAD listening
  const stopListening = useCallback(() => {
    console.log('🛑 VAD: Stopping listening...');
    
    setState({
      isListening: false,
      isRecording: false,
      isSpeaking: false,
      volume: 0,
      speechDuration: 0,
      silenceDuration: 0
    });

    // Cancel animation frame
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    // Stop recording if active
    if (mediaRecorderRef.current && state.isRecording) {
      mediaRecorderRef.current.stop();
    }

    // Stop media stream
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
    }

    // Close audio context
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }

    // Reset refs
    mediaStreamRef.current = null;
    audioContextRef.current = null;
    analyserRef.current = null;
    mediaRecorderRef.current = null;
    speechStartTimeRef.current = null;
    silenceStartTimeRef.current = null;
    recordingStartTimeRef.current = null;

    console.log('✅ VAD: Listening stopped and cleaned up');
  }, [state]);

  // 🧹 Cleanup on unmount
  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return {
    // State
    ...state,
    
    // Methods
    startListening,
    stopListening,
    
    // Config access (for debugging)
    config: config
  };
}