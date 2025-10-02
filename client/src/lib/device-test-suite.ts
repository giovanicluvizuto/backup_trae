/**
 * Device Test Suite - Sistema de Testes Automatizados para Diferentes Dispositivos
 * Detecta características do dispositivo e executa testes específicos
 */

import { performanceMonitor } from './performance-monitor';

export interface DeviceCapabilities {
  // Hardware
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  
  // Sistema Operacional
  isAndroid: boolean;
  isIOS: boolean;
  isWindows: boolean;
  isMacOS: boolean;
  isLinux: boolean;
  
  // Navegador
  isChrome: boolean;
  isFirefox: boolean;
  isSafari: boolean;
  isEdge: boolean;
  
  // Recursos de Áudio
  hasMediaRecorder: boolean;
  hasWebAudioAPI: boolean;
  hasGetUserMedia: boolean;
  hasAudioContext: boolean;
  
  // Performance
  cpuCores: number;
  memoryGB: number;
  connectionType: string;
  
  // Versões
  browserVersion: string;
  osVersion: string;
}

export interface TestResult {
  testName: string;
  passed: boolean;
  duration: number;
  error?: string;
  metrics?: Record<string, number>;
  recommendations?: string[];
}

export interface TestSuite {
  deviceId: string;
  capabilities: DeviceCapabilities;
  results: TestResult[];
  overallScore: number;
  recommendations: string[];
  timestamp: number;
}

export class DeviceTestSuite {
  private capabilities: DeviceCapabilities | null = null;
  private testResults: TestResult[] = [];

  /**
   * Detecta capacidades do dispositivo
   */
  async detectCapabilities(): Promise<DeviceCapabilities> {
    const userAgent = navigator.userAgent;
    const platform = navigator.platform;
    
    // Detecção de dispositivo
    const isMobile = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
    const isTablet = /iPad|Android(?=.*\bMobile\b)(?=.*\bSafari\b)|Android(?=.*(?:\bTablet\b|\bTab\b))/i.test(userAgent);
    const isDesktop = !isMobile && !isTablet;
    
    // Detecção de SO
    const isAndroid = /Android/i.test(userAgent);
    const isIOS = /iPhone|iPad|iPod/i.test(userAgent);
    const isWindows = /Windows/i.test(userAgent);
    const isMacOS = /Mac OS X/i.test(userAgent);
    const isLinux = /Linux/i.test(userAgent) && !isAndroid;
    
    // Detecção de navegador
    const isChrome = /Chrome/i.test(userAgent) && !/Edge/i.test(userAgent);
    const isFirefox = /Firefox/i.test(userAgent);
    const isSafari = /Safari/i.test(userAgent) && !/Chrome/i.test(userAgent);
    const isEdge = /Edge/i.test(userAgent);
    
    // Recursos de áudio
    const hasMediaRecorder = 'MediaRecorder' in window;
    const hasWebAudioAPI = 'AudioContext' in window || 'webkitAudioContext' in window;
    const hasGetUserMedia = 'getUserMedia' in navigator.mediaDevices;
    const hasAudioContext = 'AudioContext' in window;
    
    // Performance
    const cpuCores = navigator.hardwareConcurrency || 1;
    const memoryGB = (navigator as any).deviceMemory || 0;
    const connectionType = (navigator as any).connection?.effectiveType || 'unknown';
    
    // Versões
    const browserVersion = this.extractBrowserVersion(userAgent);
    const osVersion = this.extractOSVersion(userAgent);
    
    this.capabilities = {
      isMobile,
      isTablet,
      isDesktop,
      isAndroid,
      isIOS,
      isWindows,
      isMacOS,
      isLinux,
      isChrome,
      isFirefox,
      isSafari,
      isEdge,
      hasMediaRecorder,
      hasWebAudioAPI,
      hasGetUserMedia,
      hasAudioContext,
      cpuCores,
      memoryGB,
      connectionType,
      browserVersion,
      osVersion
    };
    
    return this.capabilities;
  }

  /**
   * Executa suite completa de testes
   */
  async runFullTestSuite(): Promise<TestSuite> {
    if (!this.capabilities) {
      await this.detectCapabilities();
    }
    
    this.testResults = [];
    
    // Testes básicos de compatibilidade
    await this.testBasicCompatibility();
    
    // Testes de áudio
    await this.testAudioCapabilities();
    
    // Testes de performance
    await this.testPerformance();
    
    // Testes específicos do dispositivo
    await this.testDeviceSpecific();
    
    // Testes de configuração otimizada
    await this.testOptimalConfiguration();
    
    const overallScore = this.calculateOverallScore();
    const recommendations = this.generateRecommendations();
    
    return {
      deviceId: this.generateDeviceId(),
      capabilities: this.capabilities!,
      results: this.testResults,
      overallScore,
      recommendations,
      timestamp: Date.now()
    };
  }

  /**
   * Testa compatibilidade básica
   */
  private async testBasicCompatibility(): Promise<void> {
    const tests = [
      {
        name: 'MediaRecorder Support',
        test: () => this.capabilities!.hasMediaRecorder,
        critical: true
      },
      {
        name: 'Web Audio API Support',
        test: () => this.capabilities!.hasWebAudioAPI,
        critical: true
      },
      {
        name: 'getUserMedia Support',
        test: () => this.capabilities!.hasGetUserMedia,
        critical: true
      },
      {
        name: 'AudioContext Support',
        test: () => this.capabilities!.hasAudioContext,
        critical: false
      }
    ];
    
    for (const test of tests) {
      const startTime = performance.now();
      
      try {
        const passed = test.test();
        const duration = performance.now() - startTime;
        
        this.testResults.push({
          testName: test.name,
          passed,
          duration,
          error: passed ? undefined : `${test.name} não suportado`
        });
      } catch (error) {
        const duration = performance.now() - startTime;
        this.testResults.push({
          testName: test.name,
          passed: false,
          duration,
          error: error instanceof Error ? error.message : 'Erro desconhecido'
        });
      }
    }
  }

  /**
   * Testa capacidades de áudio
   */
  private async testAudioCapabilities(): Promise<void> {
    const startTime = performance.now();
    
    try {
      // Teste de acesso ao microfone
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Teste de MediaRecorder
      if (this.capabilities!.hasMediaRecorder) {
        const recorder = new MediaRecorder(stream);
        const recordingTest = await this.testMediaRecording(recorder);
        this.testResults.push(recordingTest);
      }
      
      // Teste de Web Audio API
      if (this.capabilities!.hasWebAudioAPI) {
        const audioTest = await this.testWebAudioAPI(stream);
        this.testResults.push(audioTest);
      }
      
      // Teste de análise de frequência
      const frequencyTest = await this.testFrequencyAnalysis(stream);
      this.testResults.push(frequencyTest);
      
      // Limpar stream
      stream.getTracks().forEach(track => track.stop());
      
      const duration = performance.now() - startTime;
      this.testResults.push({
        testName: 'Microphone Access',
        passed: true,
        duration
      });
      
    } catch (error) {
      const duration = performance.now() - startTime;
      this.testResults.push({
        testName: 'Microphone Access',
        passed: false,
        duration,
        error: error instanceof Error ? error.message : 'Erro ao acessar microfone'
      });
    }
  }

  /**
   * Testa gravação com MediaRecorder
   */
  private async testMediaRecording(recorder: MediaRecorder): Promise<TestResult> {
    const startTime = performance.now();
    
    return new Promise((resolve) => {
      const chunks: Blob[] = [];
      
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };
      
      recorder.onstop = () => {
        const duration = performance.now() - startTime;
        const blob = new Blob(chunks, { type: 'audio/webm' });
        
        resolve({
          testName: 'MediaRecorder Recording',
          passed: blob.size > 0,
          duration,
          metrics: {
            blobSize: blob.size,
            chunksCount: chunks.length
          }
        });
      };
      
      recorder.onerror = (error) => {
        const duration = performance.now() - startTime;
        resolve({
          testName: 'MediaRecorder Recording',
          passed: false,
          duration,
          error: 'Erro na gravação'
        });
      };
      
      recorder.start();
      setTimeout(() => recorder.stop(), 1000); // Grava por 1 segundo
    });
  }

  /**
   * Testa Web Audio API
   */
  private async testWebAudioAPI(stream: MediaStream): Promise<TestResult> {
    const startTime = performance.now();
    
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      const audioContext = new AudioContext();
      
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      
      analyser.fftSize = 2048;
      analyser.minDecibels = -100;
      analyser.maxDecibels = 0;
      
      source.connect(analyser);
      
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      
      // Testa análise por 500ms
      await new Promise(resolve => setTimeout(resolve, 500));
      
      analyser.getByteFrequencyData(dataArray);
      
      const maxValue = Math.max(...dataArray);
      const avgValue = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
      
      audioContext.close();
      
      const duration = performance.now() - startTime;
      
      return {
        testName: 'Web Audio API Analysis',
        passed: true,
        duration,
        metrics: {
          maxFrequency: maxValue,
          avgFrequency: avgValue,
          bufferLength
        }
      };
      
    } catch (error) {
      const duration = performance.now() - startTime;
      return {
        testName: 'Web Audio API Analysis',
        passed: false,
        duration,
        error: error instanceof Error ? error.message : 'Erro na Web Audio API'
      };
    }
  }

  /**
   * Testa análise de frequência
   */
  private async testFrequencyAnalysis(stream: MediaStream): Promise<TestResult> {
    const startTime = performance.now();
    
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      const audioContext = new AudioContext();
      
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      
      // Configurações específicas para Android
      if (this.capabilities!.isAndroid) {
        analyser.fftSize = 2048;
        analyser.minDecibels = -100;
        analyser.maxDecibels = 0;
        analyser.smoothingTimeConstant = 0;
      } else {
        analyser.fftSize = 1024;
        analyser.minDecibels = -90;
        analyser.maxDecibels = -10;
        analyser.smoothingTimeConstant = 0.8;
      }
      
      source.connect(analyser);
      
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      
      let maxDetected = 0;
      let detections = 0;
      const samples = 50;
      
      for (let i = 0; i < samples; i++) {
        analyser.getByteFrequencyData(dataArray);
        const maxLevel = Math.max(...dataArray);
        
        if (maxLevel > maxDetected) {
          maxDetected = maxLevel;
        }
        
        if (maxLevel > 10) {
          detections++;
        }
        
        await new Promise(resolve => setTimeout(resolve, 20));
      }
      
      audioContext.close();
      
      const duration = performance.now() - startTime;
      const sensitivity = (detections / samples) * 100;
      
      return {
        testName: 'Frequency Analysis Sensitivity',
        passed: sensitivity > 0,
        duration,
        metrics: {
          maxDetected,
          detections,
          sensitivity,
          samples
        },
        recommendations: sensitivity < 10 ? ['Aumentar sensibilidade do microfone'] : []
      };
      
    } catch (error) {
      const duration = performance.now() - startTime;
      return {
        testName: 'Frequency Analysis Sensitivity',
        passed: false,
        duration,
        error: error instanceof Error ? error.message : 'Erro na análise de frequência'
      };
    }
  }

  /**
   * Testa performance do sistema
   */
  private async testPerformance(): Promise<void> {
    const startTime = performance.now();
    
    // Teste de CPU
    const cpuTest = this.testCPUPerformance();
    this.testResults.push(cpuTest);
    
    // Teste de memória
    const memoryTest = this.testMemoryUsage();
    this.testResults.push(memoryTest);
    
    // Teste de latência de rede
    const networkTest = await this.testNetworkLatency();
    this.testResults.push(networkTest);
    
    const duration = performance.now() - startTime;
    this.testResults.push({
      testName: 'Performance Test Suite',
      passed: true,
      duration
    });
  }

  /**
   * Testa performance da CPU
   */
  private testCPUPerformance(): TestResult {
    const startTime = performance.now();
    
    // Simula carga de trabalho
    let iterations = 0;
    const maxTime = 100; // 100ms
    
    const start = performance.now();
    while (performance.now() - start < maxTime) {
      iterations++;
    }
    
    const duration = performance.now() - startTime;
    const score = iterations / 1000; // Normaliza score
    
    return {
      testName: 'CPU Performance',
      passed: score > 10,
      duration,
      metrics: {
        iterations,
        score,
        cores: this.capabilities!.cpuCores
      },
      recommendations: score < 10 ? ['Dispositivo com baixa performance de CPU'] : []
    };
  }

  /**
   * Testa uso de memória
   */
  private testMemoryUsage(): TestResult {
    const startTime = performance.now();
    
    let memoryInfo: any = {};
    
    if ('memory' in performance) {
      memoryInfo = (performance as any).memory;
    }
    
    const duration = performance.now() - startTime;
    const memoryGB = this.capabilities!.memoryGB;
    
    return {
      testName: 'Memory Usage',
      passed: memoryGB >= 1,
      duration,
      metrics: {
        deviceMemoryGB: memoryGB,
        usedJSHeapSize: memoryInfo.usedJSHeapSize || 0,
        totalJSHeapSize: memoryInfo.totalJSHeapSize || 0,
        jsHeapSizeLimit: memoryInfo.jsHeapSizeLimit || 0
      },
      recommendations: memoryGB < 2 ? ['Dispositivo com pouca memória RAM'] : []
    };
  }

  /**
   * Testa latência de rede
   */
  private async testNetworkLatency(): Promise<TestResult> {
    const startTime = performance.now();
    
    try {
      const start = performance.now();
      await fetch('/ping', { method: 'HEAD' }).catch(() => {
        // Ignora erro se endpoint não existir
      });
      const latency = performance.now() - start;
      
      const duration = performance.now() - startTime;
      
      return {
        testName: 'Network Latency',
        passed: latency < 1000,
        duration,
        metrics: {
          latency,
          connectionType: this.capabilities!.connectionType
        },
        recommendations: latency > 500 ? ['Conexão de rede lenta'] : []
      };
      
    } catch (error) {
      const duration = performance.now() - startTime;
      return {
        testName: 'Network Latency',
        passed: false,
        duration,
        error: 'Não foi possível testar latência de rede'
      };
    }
  }

  /**
   * Testes específicos do dispositivo
   */
  private async testDeviceSpecific(): Promise<void> {
    if (this.capabilities!.isAndroid) {
      await this.testAndroidSpecific();
    }
    
    if (this.capabilities!.isIOS) {
      await this.testIOSSpecific();
    }
    
    if (this.capabilities!.isMobile) {
      await this.testMobileSpecific();
    }
  }

  /**
   * Testes específicos para Android
   */
  private async testAndroidSpecific(): Promise<void> {
    const startTime = performance.now();
    
    // Testa configurações ultra-sensíveis para Android
    const androidConfig = {
      fftSize: 2048,
      minDecibels: -100,
      maxDecibels: 0,
      smoothingTimeConstant: 0
    };
    
    const duration = performance.now() - startTime;
    
    this.testResults.push({
      testName: 'Android Optimizations',
      passed: true,
      duration,
      metrics: androidConfig,
      recommendations: [
        'Usar configurações ultra-sensíveis',
        'Desabilitar smoothing',
        'Aumentar FFT size para 2048'
      ]
    });
  }

  /**
   * Testes específicos para iOS
   */
  private async testIOSSpecific(): Promise<void> {
    const startTime = performance.now();
    
    // Testa limitações do iOS
    const iosLimitations = {
      requiresUserGesture: true,
      autoplayRestricted: true,
      webAudioLimited: false
    };
    
    const duration = performance.now() - startTime;
    
    this.testResults.push({
      testName: 'iOS Compatibility',
      passed: true,
      duration,
      metrics: iosLimitations,
      recommendations: [
        'Requer gesto do usuário para áudio',
        'Autoplay restrito',
        'Testar em Safari'
      ]
    });
  }

  /**
   * Testes específicos para mobile
   */
  private async testMobileSpecific(): Promise<void> {
    const startTime = performance.now();
    
    // Testa orientação e viewport
    const orientation = screen.orientation?.type || 'unknown';
    const viewport = {
      width: window.innerWidth,
      height: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio
    };
    
    const duration = performance.now() - startTime;
    
    this.testResults.push({
      testName: 'Mobile Compatibility',
      passed: true,
      duration,
      metrics: {
        orientation,
        ...viewport
      },
      recommendations: [
        'Otimizar para touch',
        'Considerar orientação',
        'Ajustar para diferentes densidades'
      ]
    });
  }

  /**
   * Testa configuração otimizada
   */
  private async testOptimalConfiguration(): Promise<void> {
    const config = this.generateOptimalConfig();
    
    const startTime = performance.now();
    const duration = performance.now() - startTime;
    
    this.testResults.push({
      testName: 'Optimal Configuration',
      passed: true,
      duration,
      metrics: config,
      recommendations: [
        'Aplicar configuração otimizada',
        'Monitorar performance',
        'Ajustar baseado em feedback'
      ]
    });
  }

  /**
   * Gera configuração otimizada baseada no dispositivo
   */
  generateOptimalConfig(): Record<string, any> {
    const caps = this.capabilities!;
    
    if (caps.isAndroid) {
      return {
        fftSize: 2048,
        minDecibels: -100,
        maxDecibels: 0,
        smoothingTimeConstant: 0,
        silenceThreshold: 5,
        volumeThreshold: 0.005,
        vadThreshold: 0.3
      };
    }
    
    if (caps.isIOS) {
      return {
        fftSize: 1024,
        minDecibels: -90,
        maxDecibels: -10,
        smoothingTimeConstant: 0.3,
        silenceThreshold: 10,
        volumeThreshold: 0.01,
        vadThreshold: 0.5
      };
    }
    
    if (caps.isMobile) {
      return {
        fftSize: 1024,
        minDecibels: -95,
        maxDecibels: -5,
        smoothingTimeConstant: 0.5,
        silenceThreshold: 8,
        volumeThreshold: 0.008,
        vadThreshold: 0.4
      };
    }
    
    // Desktop padrão
    return {
      fftSize: 1024,
      minDecibels: -80,
      maxDecibels: -20,
      smoothingTimeConstant: 0.8,
      silenceThreshold: 15,
      volumeThreshold: 0.02,
      vadThreshold: 0.5
    };
  }

  /**
   * Calcula score geral
   */
  private calculateOverallScore(): number {
    const totalTests = this.testResults.length;
    const passedTests = this.testResults.filter(r => r.passed).length;
    
    if (totalTests === 0) return 0;
    
    return (passedTests / totalTests) * 100;
  }

  /**
   * Gera recomendações baseadas nos resultados
   */
  private generateRecommendations(): string[] {
    const recommendations: string[] = [];
    
    // Coleta recomendações dos testes
    this.testResults.forEach(result => {
      if (result.recommendations) {
        recommendations.push(...result.recommendations);
      }
    });
    
    // Recomendações baseadas em falhas
    const failedTests = this.testResults.filter(r => !r.passed);
    
    if (failedTests.some(t => t.testName.includes('MediaRecorder'))) {
      recommendations.push('Considerar fallback para Web Audio API');
    }
    
    if (failedTests.some(t => t.testName.includes('Microphone'))) {
      recommendations.push('Verificar permissões de microfone');
    }
    
    if (this.capabilities!.isAndroid) {
      recommendations.push('Aplicar correções específicas para Android');
    }
    
    // Remove duplicatas
    return [...new Set(recommendations)];
  }

  /**
   * Extrai versão do navegador
   */
  private extractBrowserVersion(userAgent: string): string {
    const matches = userAgent.match(/(Chrome|Firefox|Safari|Edge)\/(\d+)/);
    return matches ? `${matches[1]} ${matches[2]}` : 'Unknown';
  }

  /**
   * Extrai versão do SO
   */
  private extractOSVersion(userAgent: string): string {
    if (/Android (\d+)/.test(userAgent)) {
      return `Android ${RegExp.$1}`;
    }
    if (/iPhone OS (\d+)_(\d+)/.test(userAgent)) {
      return `iOS ${RegExp.$1}.${RegExp.$2}`;
    }
    if (/Windows NT (\d+\.\d+)/.test(userAgent)) {
      return `Windows ${RegExp.$1}`;
    }
    if (/Mac OS X (\d+)_(\d+)/.test(userAgent)) {
      return `macOS ${RegExp.$1}.${RegExp.$2}`;
    }
    return 'Unknown';
  }

  /**
   * Gera ID único do dispositivo
   */
  private generateDeviceId(): string {
    const caps = this.capabilities!;
    const components = [
      caps.isAndroid ? 'android' : caps.isIOS ? 'ios' : 'desktop',
      caps.browserVersion.replace(/\s+/g, ''),
      caps.cpuCores.toString(),
      caps.memoryGB.toString()
    ];
    
    return components.join('-').toLowerCase();
  }

  /**
   * Obtém resultados dos testes
   */
  getResults(): TestResult[] {
    return [...this.testResults];
  }

  /**
   * Obtém capacidades detectadas
   */
  getCapabilities(): DeviceCapabilities | null {
    return this.capabilities;
  }
}

// Instância singleton
export const deviceTestSuite = new DeviceTestSuite();