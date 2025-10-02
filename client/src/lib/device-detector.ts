/**
 * Device Detector - Detecção robusta de dispositivos
 * Identifica Android vs PC para otimizar experiência de voz
 * Suporte para diferentes navegadores e versões
 */

export interface DeviceInfo {
  isAndroid: boolean;
  isIOS: boolean;
  isMobile: boolean;
  isDesktop: boolean;
  browser: string;
  browserVersion: string;
  androidVersion?: string;
  supportsWebSpeech: boolean;
  supportsWebGPU: boolean;
  supportsOfflineAI: boolean;
  recommendedEngine: 'openai' | 'local' | 'hybrid';
}

export interface PerformanceCapabilities {
  cpuCores: number;
  memoryGB: number;
  connectionType: string;
  isLowPowerDevice: boolean;
  canRunLocalAI: boolean;
  preferredModelSize: 'tiny' | 'small' | 'medium' | 'large';
}

export class DeviceDetector {
  private static instance: DeviceDetector;
  private deviceInfo: DeviceInfo | null = null;
  private performanceInfo: PerformanceCapabilities | null = null;

  private constructor() {}

  static getInstance(): DeviceDetector {
    if (!DeviceDetector.instance) {
      DeviceDetector.instance = new DeviceDetector();
    }
    return DeviceDetector.instance;
  }

  /**
   * Detecta informações completas do dispositivo
   */
  async detectDevice(): Promise<DeviceInfo> {
    if (this.deviceInfo) {
      return this.deviceInfo;
    }

    const userAgent = navigator.userAgent.toLowerCase();
    console.log('🔍 [DeviceDetector] User Agent:', userAgent);

    // Detecção de plataforma
    const isAndroid = this.detectAndroid(userAgent);
    const isIOS = this.detectIOS(userAgent);
    const isMobile = this.detectMobile(userAgent);
    const isDesktop = !isMobile;

    // Detecção de navegador
    const browserInfo = this.detectBrowser(userAgent);
    
    // Versão do Android
    const androidVersion = isAndroid ? this.extractAndroidVersion(userAgent) : undefined;

    // Capacidades do navegador
    const supportsWebSpeech = this.checkWebSpeechSupport();
    const supportsWebGPU = await this.checkWebGPUSupport();
    const supportsOfflineAI = this.checkOfflineAISupport();

    // Recomendação de engine
    const recommendedEngine = this.recommendEngine(isAndroid, isDesktop, supportsOfflineAI);

    this.deviceInfo = {
      isAndroid,
      isIOS,
      isMobile,
      isDesktop,
      browser: browserInfo.name,
      browserVersion: browserInfo.version,
      androidVersion,
      supportsWebSpeech,
      supportsWebGPU,
      supportsOfflineAI,
      recommendedEngine
    };

    console.log('✅ [DeviceDetector] Dispositivo detectado:', this.deviceInfo);
    return this.deviceInfo;
  }

  /**
   * Analisa capacidades de performance do dispositivo
   */
  async analyzePerformance(): Promise<PerformanceCapabilities> {
    if (this.performanceInfo) {
      return this.performanceInfo;
    }

    // Detectar número de cores da CPU
    const cpuCores = navigator.hardwareConcurrency || 4;

    // Estimar memória disponível
    const memoryGB = this.estimateMemory();

    // Tipo de conexão
    const connectionType = this.getConnectionType();

    // Verificar se é dispositivo de baixo poder
    const isLowPowerDevice = this.isLowPowerDevice();

    // Verificar se pode rodar IA local
    const canRunLocalAI = this.canRunLocalAI(cpuCores, memoryGB, isLowPowerDevice);

    // Tamanho de modelo preferido
    const preferredModelSize = this.getPreferredModelSize(cpuCores, memoryGB, isLowPowerDevice);

    this.performanceInfo = {
      cpuCores,
      memoryGB,
      connectionType,
      isLowPowerDevice,
      canRunLocalAI,
      preferredModelSize
    };

    console.log('📊 [DeviceDetector] Performance analisada:', this.performanceInfo);
    return this.performanceInfo;
  }

  /**
   * Detecta Android com alta precisão
   */
  private detectAndroid(userAgent: string): boolean {
    return /android/i.test(userAgent) && !/windows phone/i.test(userAgent);
  }

  /**
   * Detecta iOS
   */
  private detectIOS(userAgent: string): boolean {
    return /ipad|iphone|ipod/i.test(userAgent);
  }

  /**
   * Detecta dispositivos móveis
   */
  private detectMobile(userAgent: string): boolean {
    return /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent) ||
           (navigator.maxTouchPoints && navigator.maxTouchPoints > 2);
  }

  /**
   * Detecta navegador e versão
   */
  private detectBrowser(userAgent: string): { name: string; version: string } {
    let name = 'unknown';
    let version = 'unknown';

    if (userAgent.includes('chrome') && !userAgent.includes('edg')) {
      name = 'chrome';
      const match = userAgent.match(/chrome\/(\d+)/);
      version = match ? match[1] : 'unknown';
    } else if (userAgent.includes('firefox')) {
      name = 'firefox';
      const match = userAgent.match(/firefox\/(\d+)/);
      version = match ? match[1] : 'unknown';
    } else if (userAgent.includes('safari') && !userAgent.includes('chrome')) {
      name = 'safari';
      const match = userAgent.match(/version\/(\d+)/);
      version = match ? match[1] : 'unknown';
    } else if (userAgent.includes('edg')) {
      name = 'edge';
      const match = userAgent.match(/edg\/(\d+)/);
      version = match ? match[1] : 'unknown';
    }

    return { name, version };
  }

  /**
   * Extrai versão do Android
   */
  private extractAndroidVersion(userAgent: string): string | undefined {
    const match = userAgent.match(/android (\d+(?:\.\d+)*)/i);
    return match ? match[1] : undefined;
  }

  /**
   * Verifica suporte à Web Speech API
   */
  private checkWebSpeechSupport(): boolean {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition) &&
           !!(window.speechSynthesis);
  }

  /**
   * Verifica suporte ao WebGPU
   */
  private async checkWebGPUSupport(): Promise<boolean> {
    try {
      if (!navigator.gpu) return false;
      const adapter = await navigator.gpu.requestAdapter();
      return !!adapter;
    } catch {
      return false;
    }
  }

  /**
   * Verifica suporte à IA offline
   */
  private checkOfflineAISupport(): boolean {
    // Verifica se o navegador suporta WebAssembly e Workers
    return typeof WebAssembly !== 'undefined' && 
           typeof Worker !== 'undefined' &&
           typeof SharedArrayBuffer !== 'undefined';
  }

  /**
   * Recomenda engine baseado nas capacidades
   * SEGURANÇA: Android NUNCA deve usar OpenAI
   */
  private recommendEngine(isAndroid: boolean, isDesktop: boolean, supportsOfflineAI: boolean): 'openai' | 'local' | 'hybrid' {
    // REGRA CRÍTICA: Android SEMPRE usa sistema local
    if (isAndroid) {
      console.log('🔒 [DeviceDetector] Android detectado - forçando sistema LOCAL (sem OpenAI)');
      return 'local';
    }
    
    if (isDesktop && !isAndroid) {
      // Desktop: usar OpenAI para melhor qualidade
      return 'openai';
    } else {
      // Fallback para local em casos duvidosos
      return 'local';
    }
  }

  /**
   * Estima memória disponível
   */
  private estimateMemory(): number {
    // @ts-ignore - propriedade experimental
    const deviceMemory = navigator.deviceMemory;
    if (deviceMemory) {
      return deviceMemory;
    }

    // Estimativa baseada no user agent
    const userAgent = navigator.userAgent.toLowerCase();
    if (userAgent.includes('android')) {
      // Android geralmente tem menos memória
      return 4; // 4GB estimado
    } else {
      // Desktop geralmente tem mais memória
      return 8; // 8GB estimado
    }
  }

  /**
   * Obtém tipo de conexão
   */
  private getConnectionType(): string {
    // @ts-ignore - propriedade experimental
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    return connection?.effectiveType || 'unknown';
  }

  /**
   * Verifica se é dispositivo de baixo poder
   */
  private isLowPowerDevice(): boolean {
    const userAgent = navigator.userAgent.toLowerCase();
    const cpuCores = navigator.hardwareConcurrency || 4;
    
    // Dispositivos com poucos cores ou Android antigo
    return cpuCores <= 2 || 
           userAgent.includes('android 4') || 
           userAgent.includes('android 5') ||
           userAgent.includes('android 6');
  }

  /**
   * Verifica se pode rodar IA local
   */
  private canRunLocalAI(cpuCores: number, memoryGB: number, isLowPower: boolean): boolean {
    return cpuCores >= 4 && memoryGB >= 4 && !isLowPower;
  }

  /**
   * Determina tamanho de modelo preferido
   */
  private getPreferredModelSize(cpuCores: number, memoryGB: number, isLowPower: boolean): 'tiny' | 'small' | 'medium' | 'large' {
    if (isLowPower || cpuCores <= 2 || memoryGB <= 2) {
      return 'tiny';
    } else if (cpuCores <= 4 || memoryGB <= 4) {
      return 'small';
    } else if (cpuCores <= 8 || memoryGB <= 8) {
      return 'medium';
    } else {
      return 'large';
    }
  }

  /**
   * Obtém informações do dispositivo (cache)
   */
  getDeviceInfo(): DeviceInfo | null {
    return this.deviceInfo;
  }

  /**
   * Obtém informações de performance (cache)
   */
  getPerformanceInfo(): PerformanceCapabilities | null {
    return this.performanceInfo;
  }

  /**
   * Limpa cache de detecção
   */
  clearCache(): void {
    this.deviceInfo = null;
    this.performanceInfo = null;
  }
}

// Instância singleton
export const deviceDetector = DeviceDetector.getInstance();

// Funções de conveniência
export const isAndroidDevice = async (): Promise<boolean> => {
  const info = await deviceDetector.detectDevice();
  return info.isAndroid;
};

export const isDesktopDevice = async (): Promise<boolean> => {
  const info = await deviceDetector.detectDevice();
  return info.isDesktop;
};

export const getRecommendedEngine = async (): Promise<'openai' | 'local' | 'hybrid'> => {
  const info = await deviceDetector.detectDevice();
  return info.recommendedEngine;
};

export const canUseLocalAI = async (): Promise<boolean> => {
  const performance = await deviceDetector.analyzePerformance();
  return performance.canRunLocalAI;
};