import { useState, useRef } from "react";
import { Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EmotionData {
  emotion: string;
  intensity: number;
  confidence: number;
  context: string;
  suggestions: string;
}

interface SimpleFaceCameraProps {
  onEmotionAnalyzed: (emotion: EmotionData) => void;
}

export default function SimpleFaceCamera({ onEmotionAnalyzed }: SimpleFaceCameraProps) {
  const [cameraOn, setCameraOn] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [lastResult, setLastResult] = useState<EmotionData | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const handleCameraToggle = async () => {
    if (cameraOn) {
      // Desligar câmera
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      setCameraOn(false);
      setErrorMsg("");
      console.log("📷 Câmera desligada");
    } else {
      // Ligar câmera
      setErrorMsg("");
      console.log("📷 Tentando ligar câmera...");
      
      // Verificar se getUserMedia está disponível
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMsg("❌ Seu navegador não suporta acesso à câmera. Use Chrome, Firefox ou Safari mais recente.");
        return;
      }
      
      try {
        // Tentar múltiplas configurações para garantir compatibilidade
        let stream: MediaStream | null = null;
        
        const configs = [
          { video: { facingMode: 'user' }, audio: false },
          { video: true, audio: false },
          { video: { width: 640, height: 480 }, audio: false }
        ];
        
        for (const config of configs) {
          try {
            console.log("🔄 Testando configuração:", config);
            stream = await navigator.mediaDevices.getUserMedia(config);
            console.log("✅ Stream obtido com config:", config);
            break;
          } catch (err) {
            console.log("⚠️ Config falhou:", config, err);
            continue;
          }
        }
        
        if (!stream) {
          throw new Error("Não foi possível obter stream com nenhuma configuração");
        }
        
        if (videoRef.current) {
          console.log("📹 Conectando stream ao elemento de vídeo...");
          
          const video = videoRef.current;
          video.srcObject = stream;
          streamRef.current = stream;
          
          // Configurar propriedades do vídeo
          video.autoplay = true;
          video.playsInline = true;
          video.muted = true;
          
          // Forçar reprodução imediata
          const startVideo = async () => {
            try {
              setCameraOn(true);
              console.log("✅ Estado da câmera atualizado!");
              
              await video.play();
              console.log("✅ Vídeo reproduzindo!");
              
              // Iniciar análise após 2 segundos
              setTimeout(() => {
                const interval = setInterval(captureAndAnalyze, 4000);
                console.log("🔄 Análise automática iniciada!");
              }, 2000);
              
            } catch (playErr: any) {
              console.error("❌ Erro ao reproduzir:", playErr);
              setErrorMsg("Erro ao reproduzir vídeo: " + playErr.message);
            }
          };
          
          // Tentar reproduzir assim que os metadados carregarem
          video.onloadedmetadata = () => {
            console.log("📹 Metadados carregados, iniciando reprodução...");
            startVideo();
          };
          
          // Fallback: tentar reproduzir após 500ms
          setTimeout(() => {
            if (video.readyState >= 2) {
              console.log("🔄 Fallback: forçando reprodução...");
              startVideo();
            }
          }, 500);
          
          video.onerror = (e) => {
            console.error("❌ Erro no elemento video:", e);
            setErrorMsg("Erro no elemento de vídeo");
          };
        }
      } catch (error: any) {
        console.error("❌ Erro detalhado na câmera:", error);
        
        let msg = "❌ ";
        if (error.name === 'NotAllowedError') {
          msg += "Permissão negada! Clique no ícone 🔒 ou 📷 na barra do navegador e permita o acesso à câmera.";
        } else if (error.name === 'NotFoundError') {
          msg += "Câmera não encontrada. Verifique se você tem uma câmera conectada.";
        } else if (error.name === 'NotReadableError') {
          msg += "Câmera está sendo usada por outro aplicativo. Feche outros programas que usam câmera.";
        } else if (error.name === 'OverconstrainedError') {
          msg += "Sua câmera não atende aos requisitos. Tente com uma câmera diferente.";
        } else {
          msg += `Erro: ${error.message || "Problema desconhecido"}. Tente recarregar a página.`;
        }
        
        setErrorMsg(msg);
      }
    }
  };

  const captureAndAnalyze = async () => {
    if (!videoRef.current || !canvasRef.current || analyzing || !cameraOn) return;
    
    setAnalyzing(true);
    
    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) return;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0);
      
      const imageData = canvas.toDataURL('image/jpeg', 0.7);
      
      console.log("📸 Capturando para análise...");
      
      const response = await fetch('/api/analyze-emotion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData })
      });
      
      if (response.ok) {
        const result: EmotionData = await response.json();
        setLastResult(result);
        onEmotionAnalyzed(result);
        console.log(`🎭 Detectado: ${result.emotion} (${result.intensity}/10)`);
      } else {
        throw new Error(`Emotion analysis API error: ${response.status}`);
      }
    } catch (err) {
      console.error("❌ Erro na análise:", err);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-4">
      <h3 className="text-white font-medium">Análise de Expressões</h3>
      
      <Button
        onClick={() => {
          console.log("🔥 BOTÃO CLICADO - Forçando acesso à câmera");
          // Força uma interação direta do usuário
          handleCameraToggle();
        }}
        variant={cameraOn ? "destructive" : "default"}
        size="sm"
        className="w-full"
      >
        {cameraOn ? (
          <>
            <CameraOff className="w-4 h-4 mr-2" />
            Desligar Câmera
          </>
        ) : (
          <>
            <Camera className="w-4 h-4 mr-2" />
            🚀 ATIVAR CÂMERA
          </>
        )}
      </Button>
      
      {!cameraOn && (
        <div className="text-yellow-400 text-xs bg-yellow-900/20 p-2 rounded">
          💡 <strong>Dica:</strong> Após clicar, o navegador deve pedir permissão para usar sua câmera. 
          Clique em "Permitir" quando aparecer o popup!
        </div>
      )}

      {errorMsg && (
        <div className="text-red-400 text-sm bg-red-900/20 p-2 rounded">
          {errorMsg}
        </div>
      )}

      {cameraOn && (
        <div className="relative">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="w-full rounded-lg bg-gray-900"
            style={{ maxWidth: '300px' }}
          />
          
          {analyzing && (
            <div className="absolute top-2 right-2 bg-blue-500 text-white px-2 py-1 rounded text-xs">
              Analisando...
            </div>
          )}
        </div>
      )}

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {lastResult && (
        <div className="bg-gray-700 rounded-lg p-3">
          <div className="text-sm text-gray-300 mb-2">Emoção detectada:</div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">
              {lastResult.emotion === 'feliz' ? '😊' :
               lastResult.emotion === 'triste' ? '😢' :
               lastResult.emotion === 'calmo' ? '😌' :
               lastResult.emotion === 'pensativo' ? '🤔' : '😐'}
            </span>
            <div>
              <div className="text-white font-medium">{lastResult.emotion}</div>
              <div className="text-sm text-gray-400">
                {lastResult.intensity}/10 • {lastResult.confidence}%
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="text-xs text-gray-500 text-center">
        {cameraOn ? "🟢 Câmera ativa" : "🔴 Câmera desligada"}
      </div>
    </div>
  );
}