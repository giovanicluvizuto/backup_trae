import { useState, useRef, useEffect } from "react";
import { Camera, CameraOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export default function DirectCamera() {
  const { t } = useI18n();
  const [cameraState, setCameraState] = useState<'off' | 'requesting' | 'on' | 'error'>('off');
  const [errorMessage, setErrorMessage] = useState('');
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startCamera = async () => {
    setCameraState('requesting');
    setErrorMessage('');

    try {
      // Configuração otimizada para celular
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: {
          width: { ideal: 640, max: 1280 },
          height: { ideal: 480, max: 720 },
          facingMode: 'user' // Câmera frontal no celular
        },
        audio: false  // IMPORTANTE: Desabilitar áudio para evitar conflito com microfone do Jesus
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        
        // Aguardar o vídeo carregar e reproduzir
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current) {
            videoRef.current.play()
              .then(() => {
                setCameraState('on');
                console.log('✅ Câmera do usuário ativa!');
              })
              .catch(err => {
                console.error('Erro ao reproduzir:', err);
                setCameraState('error');
                setErrorMessage('Erro ao iniciar reprodução da câmera');
              });
          }
        };
      }
    } catch (err: any) {
      console.error('Erro na câmera:', err);
      setCameraState('error');
      
      if (err.name === 'NotAllowedError') {
        setErrorMessage('❌ Acesso negado. Recarregue a página e permita o acesso à câmera.');
      } else if (err.name === 'NotFoundError') {
        setErrorMessage('❌ Câmera não encontrada no dispositivo');
      } else {
        setErrorMessage('❌ ' + (err.message || 'Erro desconhecido'));
      }
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        track.stop();
        console.log('🔌 Track da câmera parado:', track.kind);
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraState('off');
    setErrorMessage('');
    console.log('📹 Câmera do usuário desligada');
  };

  const retry = () => {
    stopCamera();
    setTimeout(startCamera, 100);
  };

  // Cleanup ao desmontar componente
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  return (
    <div className="w-full max-w-md mx-auto space-y-4">
      {/* Vídeo - Formato Oval igual ao Jesus */}
      <div className="flex justify-center">
        <div className="w-48 h-48 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-600 p-1 shadow-2xl">
          <div className="relative w-full h-full rounded-full overflow-hidden bg-black">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
              data-testid="video-user-camera"
            />
            
            {cameraState === 'on' && (
              <div className="absolute top-3 left-3 bg-red-500 text-white text-xs px-2 py-1 rounded-full font-bold animate-pulse">
                ● AO VIVO
              </div>
            )}
            
            {cameraState !== 'on' && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center text-white">
                  <Camera className="w-16 h-16 mx-auto mb-3 opacity-30" />
                  <p className="text-lg font-medium opacity-70">
                    {cameraState === 'requesting' ? t('camera-state-connecting') : t('your-camera')}
                  </p>
                  {cameraState === 'off' && (
                    <p className="text-sm opacity-50 mt-1">
                      {t('camera-click-button-activate')}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {/* Status - Abaixo do vídeo conforme solicitado */}
      <div className="text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <div className={`w-3 h-3 rounded-full ${
            cameraState === 'on' ? 'bg-green-500 animate-pulse' : 
            cameraState === 'requesting' ? 'bg-yellow-500 animate-pulse' :
            cameraState === 'error' ? 'bg-red-500' : 'bg-gray-500'
          }`}></div>
          <span className="text-white text-sm font-medium" data-testid={`camera-status-${cameraState}`}>
            {cameraState === 'on' && t('camera-state-connected')}
            {cameraState === 'requesting' && t('camera-state-connecting')}
            {cameraState === 'error' && t('error')}
            {cameraState === 'off' && t('camera-state-off')}
          </span>
        </div>
      </div>

      {/* Controles - Abaixo do vídeo conforme solicitado */}
      <div className="flex gap-2">
        {cameraState === 'off' && (
          <Button 
            onClick={startCamera} 
            className="flex-1 bg-blue-600 hover:bg-blue-700" 
            size="lg"
            data-testid="button-start-camera"
          >
            <Camera className="w-5 h-5 mr-2" />
            {t('button-open-camera')}
          </Button>
        )}
        
        {cameraState === 'on' && (
          <Button 
            onClick={stopCamera} 
            variant="destructive" 
            className="flex-1 bg-red-600 hover:bg-red-700" 
            size="lg"
            data-testid="button-stop-camera"
          >
            <CameraOff className="w-5 h-5 mr-2" />
            {t('button-close-camera')}
          </Button>
        )}
        
        {cameraState === 'error' && (
          <Button 
            onClick={retry} 
            variant="outline" 
            className="flex-1 bg-white/10 border-white/20 text-white hover:bg-white/20" 
            size="lg"
            data-testid="button-retry-camera"
          >
            <RefreshCw className="w-5 h-5 mr-2" />
            {t('button-try-again')}
          </Button>
        )}
        
        {cameraState === 'requesting' && (
          <Button 
            disabled 
            className="flex-1" 
            size="lg"
            data-testid="button-connecting-camera"
          >
            <RefreshCw className="w-5 h-5 mr-2 animate-spin" />
            {t('camera-state-connecting')}
          </Button>
        )}
      </div>

      {/* Mensagem de erro */}
      {errorMessage && (
        <div 
          className="bg-red-900/30 border border-red-500/50 rounded-lg p-3 text-red-200 text-sm"
          data-testid="camera-error-message"
        >
          {errorMessage}
        </div>
      )}
      
      {/* Dica importante */}
      {cameraState === 'off' && (
        <div className="text-xs text-center text-blue-300 bg-blue-900/20 p-2 rounded">
          {t('camera-tip')}
        </div>
      )}
    </div>
  );
}