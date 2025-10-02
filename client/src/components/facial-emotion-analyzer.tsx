import { useState, useRef, useEffect, useCallback } from "react";
import { Camera, CameraOff, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EmotionData {
  emotion: string;
  intensity: number;
  confidence: number;
  context: string;
  suggestions: string;
}

interface FacialEmotionAnalyzerProps {
  onEmotionAnalyzed: (emotion: EmotionData) => void;
  isVisible: boolean;
  onToggleVisibility: () => void;
}

export default function FacialEmotionAnalyzer({ 
  onEmotionAnalyzed, 
  isVisible, 
  onToggleVisibility 
}: FacialEmotionAnalyzerProps) {
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [lastEmotion, setLastEmotion] = useState<EmotionData | null>(null);
  const [cameraError, setCameraError] = useState<string>("");
  const [cameraPermission, setCameraPermission] = useState<string>("prompt");
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analysisIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Iniciar câmera
  const startCamera = useCallback(async () => {
    try {
      setCameraError("");
      console.log("📹 Tentando iniciar câmera...");
      
      // Verificar se getUserMedia está disponível
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("API de mídia não disponível neste navegador");
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        } 
      });
      
      console.log("📹 Stream de vídeo obtido com sucesso");
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        
        // Aguardar o vídeo carregar e reproduzir
        const videoElement = videoRef.current;
        
        const onVideoReady = () => {
          console.log("📹 Metadados do vídeo carregados");
          setIsCameraActive(true);
          
          // Iniciar análise automática a cada 5 segundos
          analysisIntervalRef.current = setInterval(() => {
            if (!isAnalyzing) {
              captureAndAnalyze();
            }
          }, 5000);
          
          console.log("📹 Câmera iniciada para análise de expressões - Estado atualizado!");
        };
        
        videoElement.onloadedmetadata = onVideoReady;
        
        // Começar a reproduzir o vídeo
        videoElement.play().then(() => {
          console.log("📹 Vídeo começou a reproduzir");
          // Garantir que o estado seja atualizado mesmo se onloadedmetadata não disparar
          setTimeout(() => {
            if (videoElement.videoWidth > 0 && videoElement.videoHeight > 0) {
              onVideoReady();
            }
          }, 500);
        }).catch(err => {
          console.error("Erro ao reproduzir vídeo:", err);
        });
      }
    } catch (error: any) {
      console.error("Erro ao acessar câmera:", error);
      let errorMessage = "Não foi possível acessar a câmera. ";
      
      if (error?.name === 'NotAllowedError') {
        errorMessage += "Permissão negada. Clique no ícone da câmera na barra do navegador e permita o acesso.";
      } else if (error?.name === 'NotFoundError') {
        errorMessage += "Nenhuma câmera encontrada.";
      } else if (error?.name === 'NotReadableError') {
        errorMessage += "Câmera já está sendo usada por outro aplicativo.";
      } else {
        errorMessage += error?.message || "Erro desconhecido.";
      }
      
      setCameraError(errorMessage);
    }
  }, [isAnalyzing]);

  // Parar câmera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    if (analysisIntervalRef.current) {
      clearInterval(analysisIntervalRef.current);
      analysisIntervalRef.current = null;
    }
    
    setIsCameraActive(false);
    console.log("📹 Câmera desativada");
  }, []);

  // Capturar imagem e analisar emoção
  const captureAndAnalyze = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || isAnalyzing) {
      console.log("📸 Não é possível capturar: vídeo não disponível ou já analisando");
      return;
    }
    
    setIsAnalyzing(true);
    
    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        console.error("📸 Contexto do canvas não disponível");
        return;
      }
      
      // Verificar se o vídeo tem dimensões válidas
      if (video.videoWidth === 0 || video.videoHeight === 0) {
        console.log("📸 Vídeo ainda não carregou completamente");
        return;
      }
      
      // Configurar canvas com o tamanho do vídeo
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      // Capturar frame atual
      ctx.drawImage(video, 0, 0);
      
      // Converter para base64
      const imageData = canvas.toDataURL('image/jpeg', 0.8);
      
      console.log("📸 Capturando expressão facial para análise...");
      console.log("📸 Tamanho da imagem:", imageData.length, "caracteres");
      
      // Enviar para análise
      const response = await fetch('/api/analyze-emotion', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ imageData }),
      });
      
      if (response.ok) {
        const emotionData: EmotionData = await response.json();
        setLastEmotion(emotionData);
        onEmotionAnalyzed(emotionData);
        
        console.log(`🎭 Emoção detectada: ${emotionData.emotion} (${emotionData.intensity}/10) - Confiança: ${emotionData.confidence}%`);
      } else {
        const errorData = await response.text();
        console.error("❌ Erro na análise de emoção:", response.status, errorData);
      }
    } catch (error) {
      console.error("❌ Erro ao capturar e analisar:", error);
    } finally {
      setIsAnalyzing(false);
    }
  }, [isAnalyzing, onEmotionAnalyzed]);

  // Alternar câmera
  const toggleCamera = async () => {
    console.log("🔄 Toggle camera clicked, current state:", isCameraActive);
    
    if (isCameraActive) {
      console.log("🔄 Stopping camera...");
      stopCamera();
    } else {
      console.log("🔄 Starting camera...");
      await startCamera();
    }
  };

  // Cleanup ao desmontar
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Função para obter a cor da emoção
  const getEmotionColor = (emotion: string) => {
    const colors: { [key: string]: string } = {
      'feliz': 'text-green-400',
      'triste': 'text-blue-400',
      'raiva': 'text-red-400',
      'surpresa': 'text-yellow-400',
      'medo': 'text-purple-400',
      'nojo': 'text-orange-400',
      'neutro': 'text-gray-400'
    };
    return colors[emotion] || 'text-gray-400';
  };

  // Função para obter emoji da emoção
  const getEmotionEmoji = (emotion: string) => {
    const emojis: { [key: string]: string } = {
      'feliz': '😊',
      'triste': '😢',
      'raiva': '😠',
      'surpresa': '😲',
      'medo': '😰',
      'nojo': '🤢',
      'neutro': '😐'
    };
    return emojis[emotion] || '😐';
  };

  if (!isVisible) {
    return null;
  }

  return (
    <div className="bg-gray-800 border border-gray-600 rounded-lg p-4 space-y-4">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Camera className="w-5 h-5 text-blue-400" />
          <h3 className="text-white font-medium">Análise de Expressões</h3>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={onToggleVisibility}
            variant="ghost"
            size="sm"
            className="text-gray-400 hover:text-white p-1"
          >
            {isVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* Controles da câmera */}
      <div className="flex items-center gap-3">
        <Button
          onClick={toggleCamera}
          variant={isCameraActive ? "destructive" : "default"}
          size="sm"
          className="flex items-center gap-2"
        >
          {isCameraActive ? (
            <>
              <CameraOff className="w-4 h-4" />
              Desligar Câmera
            </>
          ) : (
            <>
              <Camera className="w-4 h-4" />
              Ligar Câmera
            </>
          )}
        </Button>

        {isCameraActive && (
          <Button
            onClick={captureAndAnalyze}
            disabled={isAnalyzing}
            size="sm"
            variant="outline"
            className="flex items-center gap-2"
          >
            {isAnalyzing ? (
              <>
                <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                Analisando...
              </>
            ) : (
              "Analisar Agora"
            )}
          </Button>
        )}
      </div>

      {/* Erro da câmera */}
      {cameraError && (
        <div className="text-red-400 text-sm bg-red-900/20 p-2 rounded">
          {cameraError}
        </div>
      )}

      {/* Vídeo da câmera */}
      {isCameraActive && (
        <div className="relative">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="w-full max-w-md rounded-lg bg-gray-900"
          />
          <canvas
            ref={canvasRef}
            className="hidden"
          />
          
          {/* Indicador de análise */}
          {isAnalyzing && (
            <div className="absolute top-2 right-2 bg-blue-500 text-white px-2 py-1 rounded text-xs flex items-center gap-1">
              <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
              Analisando
            </div>
          )}
        </div>
      )}

      {/* Resultado da última análise */}
      {lastEmotion && (
        <div className="bg-gray-700 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-gray-300 text-sm">Estado Emocional Detectado:</span>
            <span className="text-xs text-gray-500">
              Confiança: {lastEmotion.confidence}%
            </span>
          </div>
          
          <div className="flex items-center gap-3">
            <span className="text-2xl">
              {getEmotionEmoji(lastEmotion.emotion)}
            </span>
            <div className="flex-1">
              <div className={`font-medium capitalize ${getEmotionColor(lastEmotion.emotion)}`}>
                {lastEmotion.emotion}
              </div>
              <div className="text-sm text-gray-400">
                Intensidade: {lastEmotion.intensity}/10
              </div>
            </div>
          </div>
          
          {lastEmotion.context && (
            <div className="text-sm text-gray-300 bg-gray-800 p-2 rounded">
              <strong>Contexto:</strong> {lastEmotion.context}
            </div>
          )}
          
          {lastEmotion.suggestions && (
            <div className="text-sm text-blue-300 bg-blue-900/20 p-2 rounded">
              <strong>Sugestão de resposta:</strong> {lastEmotion.suggestions}
            </div>
          )}
        </div>
      )}

      {/* Status */}
      <div className="text-xs text-gray-500 text-center">
        {isCameraActive ? (
          <span className="text-green-400">
            ● Monitoramento ativo - Análise automática a cada 3s
          </span>
        ) : (
          "Câmera desativada"
        )}
      </div>
    </div>
  );
}