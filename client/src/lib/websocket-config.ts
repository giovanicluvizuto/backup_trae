/**
 * Configuração robusta para WebSocket que funciona em desenvolvimento e produção
 */

export function getWebSocketUrl(path: string = '/ws'): string {
  console.log('🔍 [WebSocket Debug] Iniciando getWebSocketUrl');
  console.log('🔍 [WebSocket Debug] Path recebido:', path);
  console.log('🔍 [WebSocket Debug] window.location:', {
    protocol: window.location.protocol,
    host: window.location.host,
    hostname: window.location.hostname,
    port: window.location.port,
    href: window.location.href
  });
  console.log('🔍 [WebSocket Debug] import.meta.env:', {
    DEV: import.meta.env.DEV,
    VITE_WS_URL: import.meta.env.VITE_WS_URL,
    VITE_API_URL: import.meta.env.VITE_API_URL
  });
  
  const host = window.location.host;
  const isNgrok = host.includes('ngrok');
  const isHttps = window.location.protocol === 'https:';
  const isDev = import.meta.env.DEV;
  const isAndroid = /android/i.test(navigator.userAgent);
  
  console.log('🔍 [WebSocket Debug] Detecção de ambiente:', {
    isNgrok,
    isHttps,
    isDev,
    isAndroid,
    host
  });
  
  // PRIORIDADE 1: ngrok SEMPRE usa wss:// (tem prioridade sobre tudo)
  if (isNgrok) {
    const url = `wss://${host}${path}`;
    console.log('✅ [WebSocket Debug] NGROK detectado - usando wss://', url);
    return url;
  }
  
  // PRIORIDADE 2: Android em desenvolvimento local - usar IP da rede local
  if (isAndroid && isDev && !isNgrok) {
    const url = `ws://192.168.0.2:3001${path}`;
    console.log('✅ [WebSocket Debug] ANDROID DEV LOCAL - usando IP da rede local:', url);
    return url;
  }
  
  // PRIORIDADE 3: HTTPS SEMPRE usa wss://
  if (isHttps) {
    const url = `wss://${host}${path}`;
    console.log('✅ [WebSocket Debug] HTTPS detectado - usando wss://', url);
    return url;
  }
  
  // PRIORIDADE 4: Usar variável de ambiente se disponível (apenas para dev)
  if (isDev && import.meta.env.VITE_WS_URL) {
    const url = `${import.meta.env.VITE_WS_URL}${path}`;
    console.log('✅ [WebSocket Debug] DEV - usando VITE_WS_URL:', url);
    return url;
  }
  
  // PRIORIDADE 5: Desenvolvimento local
  if (isDev) {
    // Se estiver rodando na porta 5173 (Vite), usar proxy
    if (host.includes('5173')) {
      const url = `ws://${host}${path}`;
      console.log('✅ [WebSocket Debug] DEV - usando proxy Vite:', url);
      return url;
    }
    // Caso contrário, conectar diretamente ao servidor
    const url = `ws://localhost:3001${path}`;
    console.log('✅ [WebSocket Debug] DEV - conectando diretamente ao servidor:', url);
    return url;
  }
  
  // FALLBACK: usar protocolo baseado na página atual
  const protocol = isHttps ? 'wss:' : 'ws:';
  const url = `${protocol}//${host}${path}`;
  console.log('✅ [WebSocket Debug] FALLBACK - URL final:', url);
  return url;
}

export function getApiUrl(path: string = ''): string {
  const isAndroid = /android/i.test(navigator.userAgent);
  const isDev = import.meta.env.DEV;
  const isNgrok = window.location.host.includes('ngrok');
  
  // PRIORIDADE 1: ngrok - usar a URL atual (mantém protocolo)
  if (isNgrok) {
    return `${window.location.origin}/api${path}`;
  }
  
  // PRIORIDADE 2: Android em desenvolvimento local - usar IP da rede local
  if (isAndroid && isDev && !isNgrok) {
    return `http://192.168.0.2:3001/api${path}`;
  }
  
  // PRIORIDADE 3: Usar variável de ambiente se disponível
  if (import.meta.env.VITE_API_URL) {
    return `${import.meta.env.VITE_API_URL}/api${path}`;
  }
  
  // PRIORIDADE 4: Em desenvolvimento, usar localhost:3001 se não especificado
  if (isDev) {
    return `http://localhost:3001/api${path}`;
  }
  
  // FALLBACK: Em produção, usar a mesma origem
  return `/api${path}`;
}

/**
 * Configuração específica para diferentes ambientes
 */
export const WEBSOCKET_CONFIG = {
  // Timeout para conexão
  connectionTimeout: 10000,
  
  // Tentativas de reconexão
  maxReconnectAttempts: 5,
  
  // Intervalo entre tentativas (ms)
  reconnectInterval: 2000,
  
  // Heartbeat para manter conexão viva
  heartbeatInterval: 30000,
} as const;

/**
 * Debug helper para WebSocket
 */
export function logWebSocketDebug(message: string, data?: any) {
  if (import.meta.env.DEV) {
    console.log(`[WebSocket Debug] ${message}`, data || '');
  }
}