/**
 * Audio Worklet Processor for OpenAI Realtime API
 * Converts Float32 audio from browser to PCM16 format required by OpenAI
 * Handles real-time audio processing at 24kHz sample rate
 * Enhanced for mobile compatibility and WebRTC streaming
 */
class PCM16Processor extends AudioWorkletProcessor {
  constructor() {
    super();
    
    // Logs detalhados para depuração mobile
    console.log('🎤 [AudioWorklet] PCM16 Audio Worklet inicializado para OpenAI Realtime API');
    console.log('🔍 [AudioWorklet] Ambiente:', {
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'N/A',
      timestamp: new Date().toISOString(),
      sampleRate: sampleRate || 'N/A',
      currentTime: currentTime || 'N/A'
    });
    
    // Buffer for accumulating samples
    this.bufferSize = 4096;
    this.buffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;
    this.processedSamples = 0;
    this.lastLogTime = 0;
    this.errorCount = 0;
    
    // Enviar confirmação de carregamento para o thread principal
    this.port.postMessage({
      type: 'workletLoaded',
      timestamp: Date.now(),
      bufferSize: this.bufferSize,
      sampleRate: sampleRate || 'unknown'
    });
    
    console.log('✅ [AudioWorklet] Inicialização completa, buffer size:', this.bufferSize);
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const currentTime = Date.now();
    
    // Log periódico para verificar se está processando (a cada 10 segundos)
    if (currentTime - this.lastLogTime > 10000) {
      console.log('🔄 [AudioWorklet] Status:', {
        processedSamples: this.processedSamples,
        bufferIndex: this.bufferIndex,
        hasInput: !!(input && input.length > 0),
        inputChannels: input ? input.length : 0,
        errorCount: this.errorCount
      });
      this.lastLogTime = currentTime;
    }
    
    // Only process if we have input audio
    if (input && input.length > 0) {
      const inputChannel = input[0]; // Use first channel (mono)
      
      if (inputChannel && inputChannel.length > 0) {
        for (let i = 0; i < inputChannel.length; i++) {
          const sample = inputChannel[i];
          
          // Verificar se a amostra é válida
          if (isNaN(sample) || !isFinite(sample)) {
            this.buffer[this.bufferIndex] = 0; // Substituir por silêncio
          } else {
            this.buffer[this.bufferIndex] = sample;
          }
          
          this.bufferIndex++;
          this.processedSamples++;
          
          // When buffer is full, convert and send
          if (this.bufferIndex >= this.bufferSize) {
            this.sendAudioData();
            this.bufferIndex = 0;
          }
        }
      } else {
        // Log se não há dados no canal
        if (this.processedSamples === 0) {
          console.warn('⚠️ [AudioWorklet] Canal de entrada vazio');
        }
      }
    } else {
      // Log se não há entrada de áudio
      if (this.processedSamples === 0) {
        console.warn('⚠️ [AudioWorklet] Nenhuma entrada de áudio detectada');
      }
    }
    
    // Keep processor alive
    return true;
  }

  sendAudioData() {
    try {
      // Verificar se o buffer de entrada não está vazio
      if (!this.buffer || this.buffer.length === 0) {
        console.warn('⚠️ [AudioWorklet] Buffer de entrada vazio, evitando processamento');
        return;
      }
      
      // Convert Float32 (-1.0 to 1.0) to PCM16 (-32768 to 32767)
      const pcm16Buffer = new ArrayBuffer(this.bufferSize * 2); // 16-bit = 2 bytes per sample
      const pcm16View = new Int16Array(pcm16Buffer);
      
      let maxSample = 0;
      let nonZeroSamples = 0;
      let nanCount = 0;
      let debugSampleCount = 0;
      
      for (let i = 0; i < this.bufferSize; i++) {
        let sample = this.buffer[i];
        
        // Verificar e corrigir valores NaN/Infinito
        if (isNaN(sample) || !isFinite(sample)) {
          sample = 0; // Substituir por silêncio
          nanCount++;
        }
        
        // **CORREÇÃO CRÍTICA:** Aplicar clamping e conversão robusta em uma única operação
        // Fórmula recomendada: (Math.max(-1, Math.min(1, float32Array[i])) * 32767) >> 0
        const pcm16Value = (Math.max(-1, Math.min(1, sample)) * 32767) >> 0;
        pcm16View[i] = pcm16Value;
        
        // **DEBUG CRÍTICO:** Logar conversão Float32 para PCM16 via Debug Remoto
        if (i % 128 === 0 && Math.abs(sample) > 0.005) {
          console.log(`[DBG WORKLET] Float: ${sample.toFixed(4)} => PCM16: ${pcm16Value}`);
        }
        
        // Estatísticas básicas
        if (Math.abs(sample) > 0.001) nonZeroSamples++;
        maxSample = Math.max(maxSample, Math.abs(sample));
      }
      
      // Log se houver valores NaN
      if (nanCount > 0) {
        console.warn(`⚠️ [AudioWorklet] Detectados ${nanCount} valores NaN/Infinito, corrigidos para 0`);
      }
      
      // **DEBUG CRÍTICO:** Validar o buffer PCM16 antes de enviar
      const firstSamples = Array.from(pcm16View.slice(0, 5));
      const lastSamples = Array.from(pcm16View.slice(-5));
      const bufferSum = pcm16View.reduce((sum, val) => sum + Math.abs(val), 0);
      const rms = Math.sqrt(bufferSum / pcm16View.length);
      
      // Log detalhado para debug
      console.log('🔍 [AudioWorklet] Buffer PCM16 Debug:', {
        bufferSize: this.bufferSize,
        nonZeroSamples,
        maxSample: maxSample.toFixed(4),
        nanCount,
        firstSamples,
        lastSamples,
        rms: rms.toFixed(2),
        bufferByteLength: pcm16Buffer.byteLength,
        timestamp: Date.now()
      });
      
      // **VERIFICAÇÃO CRÍTICA:** Só enviar buffer se tiver conteúdo válido
      if (pcm16Buffer.byteLength === 0) {
        console.warn('⚠️ [AudioWorklet] Buffer vazio detectado, evitando envio');
        return;
      }
      
      // Verificar se o buffer não está vazio ou com lixo
      if (rms < 0.1 && nonZeroSamples === 0) {
        console.warn('⚠️ [AudioWorklet] Buffer parece estar vazio (RMS muito baixo)');
        return; // Não enviar buffer vazio
      }
      
      if (rms > 30000) {
        console.warn('⚠️ [AudioWorklet] RMS muito alto, possível overflow:', rms);
      }
      
      // Send PCM16 data to main thread com transferência correta do buffer
      const messageData = {
        type: 'audioData',
        audioData: pcm16Buffer,
        sampleRate: 24000, // OpenAI required sample rate
        channels: 1, // Mono
        bufferLength: this.bufferSize,
        stats: {
          maxSample,
          nonZeroSamples,
          nanCount,
          rms,
          timestamp: Date.now(),
          debugSamples: {
            first: firstSamples,
            last: lastSamples
          }
        }
      };
      
      // Transferir o buffer corretamente (importante para performance)
      this.port.postMessage(messageData, [pcm16Buffer]);
      
      // Log ocasional para verificar se está enviando dados (a cada 2 segundos)
      if (this.processedSamples % (this.bufferSize * 20) === 0) {
        console.log('📤 [AudioWorklet] Enviando dados de áudio:', {
          bufferSize: this.bufferSize,
          nonZeroSamples,
          maxSample: maxSample.toFixed(4),
          rms: rms.toFixed(2),
          totalProcessed: this.processedSamples,
          duration: `${(this.processedSamples / 24000).toFixed(2)}s`
        });
      }
      
    } catch (error) {
      this.errorCount++;
      console.error('❌ [AudioWorklet] Erro na conversão PCM16:', error);
      console.error('❌ [AudioWorklet] Detalhes do erro:', {
        errorCount: this.errorCount,
        bufferIndex: this.bufferIndex,
        bufferSize: this.bufferSize,
        errorName: error.name,
        errorMessage: error.message,
        stack: error.stack
      });
      
      this.port.postMessage({
        type: 'error',
        error: error.message,
        errorCount: this.errorCount,
        timestamp: Date.now()
      });
    }
  }
}

// Register the processor
registerProcessor('pcm16-processor', PCM16Processor);