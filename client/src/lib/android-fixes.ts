/**
 * Android Fixes - Correções específicas para Android
 * Resolve problemas de HTTPS, Web Speech API e compatibilidade
 */

export interface AndroidConfig {
  forceHTTP: boolean;
  enableWebSpeechFallback: boolean;
  useLocalAPI: boolean;
  disableSSL: boolean;
}

export class AndroidFixes {
  private static instance: AndroidFixes;
  private config: AndroidConfig;

  private constructor() {
    this.config = {
      forceHTTP: true,
      enableWebSpeechFallback: true,
      useLocalAPI: true,
      disableSSL: true
    };
  }

  static getInstance(): AndroidFixes {
    if (!AndroidFixes.instance) {
      AndroidFixes.instance = new AndroidFixes();
    }
    return AndroidFixes.instance;
  }

  /**
   * Detecta se é Android
   */
  isAndroid(): boolean {
    const userAgent = navigator.userAgent.toLowerCase();
    return userAgent.includes('android');
  }

  /**
   * Detecta se é Android (método estático)
   */
  static isAndroid(): boolean {
    const userAgent = navigator.userAgent.toLowerCase();
    return userAgent.includes('android');
  }

  /**
   * Corrige URLs para Android (força HTTP apenas para IP local)
   */
  fixURL(url: string): string {
    if (!this.isAndroid()) return url;

    // Se for ngrok, mantém HTTPS
    if (this.isNgrok()) {
      console.log('🔗 [AndroidFixes] Ngrok detectado, mantendo HTTPS:', url);
      return url;
    }

    // Se for Android local, força HTTP
    if (url.startsWith('https://')) {
      const httpUrl = url.replace('https://', 'http://');
      console.log('🔧 [AndroidFixes] Convertendo HTTPS para HTTP:', httpUrl);
      return httpUrl;
    }

    return url;
  }

  /**
   * Configura fetch para Android
   */
  createFetchConfig(): RequestInit {
    if (!this.isAndroid()) {
      return {};
    }

    return {
      mode: 'cors',
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    };
  }

  /**
   * Verifica suporte a Web Speech API
   */
  checkWebSpeechSupport(): boolean {
    const hasWebSpeech = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
    
    if (this.isAndroid() && !hasWebSpeech) {
      console.warn('⚠️ [AndroidFixes] Web Speech API não suportada, usando fallback');
      return false;
    }

    return hasWebSpeech;
  }

  /**
   * Cria configuração de Web Speech para Android
   */
  createWebSpeechConfig(): any {
    const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    
    if (!SpeechRecognition) {
      console.error('❌ [AndroidFixes] Web Speech API não disponível');
      return null;
    }

    const recognition = new SpeechRecognition();
    
    // Configurações específicas para Android
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'pt-BR';
    recognition.maxAlternatives = 1;

    return recognition;
  }

  /**
   * Fallback para síntese de voz no Android
   */
  createSpeechSynthesis(): SpeechSynthesis | null {
    if (!('speechSynthesis' in window)) {
      console.error('❌ [AndroidFixes] Speech Synthesis não disponível');
      return null;
    }

    return window.speechSynthesis;
  }

  /**
   * Detecta se está sendo acessado via ngrok
   */
  isNgrok(): boolean {
    const isNgrok = window.location.hostname.includes('ngrok') || 
                    window.location.hostname.includes('ngrok-free.dev');
    
    // Debug log
    console.log(`🔍 [ANDROID-FIXES] Ngrok detection:`, {
      hostname: window.location.hostname,
      isNgrok,
      fullUrl: window.location.href
    });
    
    return isNgrok;
  }

  /**
   * Detecta se está sendo acessado via ngrok (método estático)
   */
  static isNgrok(): boolean {
    const isNgrok = window.location.hostname.includes('ngrok') || 
                    window.location.hostname.includes('ngrok-free.dev');
    
    // Debug log
    console.log(`🔍 [ANDROID-FIXES] Ngrok detection:`, {
      hostname: window.location.hostname,
      isNgrok,
      fullUrl: window.location.href
    });
    
    return isNgrok;
  }

  /**
   * Obtém o endpoint da API baseado no ambiente
   */
  static getAPIEndpoint(): string {
    let endpoint: string;
    
    // Se for ngrok, usar a origem atual mantendo HTTPS
    if (AndroidFixes.isNgrok()) {
      endpoint = window.location.origin;
    }
    // Se for Android, usar IP local
    else if (AndroidFixes.isAndroid()) {
      endpoint = 'http://192.168.0.2:3001';
    }
    // Caso contrário, usar a origem atual
    else {
      endpoint = window.location.origin;
    }
    
    // Debug log
    console.log(`🔍 [ANDROID-FIXES] API Endpoint:`, {
      isNgrok: AndroidFixes.isNgrok(),
      isAndroid: AndroidFixes.isAndroid(),
      selectedEndpoint: endpoint,
      currentOrigin: window.location.origin
    });
    
    return endpoint;
  }

  /**
   * Configura API endpoints para Android
   */
  getAPIEndpoint(path: string): string {
    // Se for ngrok, usa a URL atual (mantém o protocolo HTTPS)
    if (this.isNgrok()) {
      console.log('🔗 [AndroidFixes] Detectado ngrok, usando URL atual:', window.location.origin);
      return `${window.location.origin}${path}`;
    }
    
    // Se for Android local, usa IP da rede
    const baseURL = this.isAndroid() 
      ? 'http://192.168.0.2:3001' 
      : window.location.origin;
    
    return `${baseURL}${path}`;
  }

  /**
   * Aplica todas as correções para Android
   */
  applyAndroidFixes(): void {
    if (!this.isAndroid()) {
      console.log('ℹ️ [AndroidFixes] Não é Android, pulando correções');
      return;
    }

    console.log('🔧 [AndroidFixes] Aplicando correções para Android...');

    // Desabilita service workers problemáticos
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(registrations => {
        registrations.forEach(registration => {
          registration.unregister();
        });
      });
    }

    // Força HTTP para requisições
    const originalFetch = window.fetch;
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const fixedUrl = this.fixURL(url);
      const fixedInit = { ...this.createFetchConfig(), ...init };
      
      return originalFetch(fixedUrl, fixedInit);
    };

    console.log('✅ [AndroidFixes] Correções aplicadas com sucesso');
  }

  /**
   * Testa conectividade da API
   */
  async testAPIConnection(): Promise<boolean> {
    try {
      const endpoint = this.getAPIEndpoint('/api/settings/public');
      const response = await fetch(endpoint, this.createFetchConfig());
      
      if (response.ok) {
        console.log('✅ [AndroidFixes] API conectada com sucesso');
        return true;
      } else {
        console.error('❌ [AndroidFixes] API retornou erro:', response.status);
        return false;
      }
    } catch (error) {
      console.error('❌ [AndroidFixes] Erro ao conectar API:', error);
      return false;
    }
  }
}

// Instância global
export const androidFixes = AndroidFixes.getInstance();

// Auto-aplicar correções se for Android
if (typeof window !== 'undefined') {
  androidFixes.applyAndroidFixes();
}