import { useState, useRef, useEffect } from "react";
import { Camera, CameraOff, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import * as faceapi from 'face-api.js';

interface ExpressionData {
  emotion: string;
  confidence: number;
  timestamp: Date;
  details: string;
}

interface ExpressionAnalyzerProps {
  onExpressionDetected?: (expression: ExpressionData) => void;
}

export default function ExpressionAnalyzer({ onExpressionDetected }: ExpressionAnalyzerProps = {}) {
  const [cameraState, setCameraState] = useState<'off' | 'requesting' | 'on' | 'analyzing' | 'loading-models'>('off');
  const [expressions, setExpressions] = useState<ExpressionData[]>([]);
  const [currentExpression, setCurrentExpression] = useState<string>('');
  const [modelsLoaded, setModelsLoaded] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analyzeIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Método para análise instantânea quando questionado
  const analyzeNow = async (): Promise<ExpressionData | null> => {
    if (cameraState === 'analyzing' || cameraState === 'on') {
      console.log('🔍 Análise instantânea solicitada!');
      return await captureAndAnalyze(true);
    }
    return null;
  };

  // Expor métodos globalmente para uso do sistema de voz e controle externo
  useEffect(() => {
    (window as any).analyzeExpressionNow = analyzeNow;
    (window as any).startExpressionCamera = startCamera;
    (window as any).stopExpressionCamera = stopCamera;
    (window as any).getExpressionCameraState = () => cameraState;
    return () => {
      delete (window as any).analyzeExpressionNow;
      delete (window as any).startExpressionCamera;
      delete (window as any).stopExpressionCamera;
      delete (window as any).getExpressionCameraState;
    };
  }, [cameraState, modelsLoaded]);

  // Carregar modelos Face-api.js
  useEffect(() => {
    loadFaceApiModels();
  }, []);

  const loadFaceApiModels = async () => {
    try {
      console.log('🤖 Carregando modelos Face-api.js...');
      
      // Carregar modelos completos como estava funcionando antes
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri('https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/'),
        faceapi.nets.faceExpressionNet.loadFromUri('https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/'),
        faceapi.nets.faceLandmark68Net.loadFromUri('https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/'),
        faceapi.nets.faceRecognitionNet.loadFromUri('https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/')
      ]);
      
      setModelsLoaded(true);
      console.log('✅ Modelos Face-api.js carregados com sucesso!');
    } catch (error) {
      console.error('❌ Erro ao carregar modelos:', error);
      console.log('⚠️ Usando análise local sem modelos Face-api.js');
      setModelsLoaded(false);
    }
  };

  const startCamera = async () => {
    setCameraState('requesting');
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: { ideal: 640 }, height: { ideal: 480 } }
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current) {
            videoRef.current.play().then(() => {
              setCameraState('on');
              console.log('✅ Câmera ativa para análise!');
            });
          }
        };
      }
    } catch (err) {
      console.error('Erro na câmera:', err);
      setCameraState('off');
    }
  };

  const startAnalyzing = () => {
    if (cameraState === 'on') {
      setCameraState('analyzing');
      setExpressions([]);
      
      // Analisar a cada 30 segundos para não sobrecarregar
      analyzeIntervalRef.current = setInterval(() => {
        captureAndAnalyze();
      }, 30000);
      
      console.log('🔍 Iniciando análise de expressões...');
    }
  };

  const stopAnalyzing = () => {
    setCameraState('on');
    
    if (analyzeIntervalRef.current) {
      clearInterval(analyzeIntervalRef.current);
      analyzeIntervalRef.current = null;
    }
    
    console.log('⏹️ Análise parada');
  };

  const captureAndAnalyze = async (isInstant: boolean = false): Promise<ExpressionData | null> => {
    if (!videoRef.current) return null;
    
    const video = videoRef.current;
    
    try {
      if (modelsLoaded) {
        if (!isInstant) {
          console.log('🔍 Análise periódica com Face-api.js OTIMIZADO...');
        } else {
          console.log('⚡ Análise INSTANTÂNEA Face-api.js solicitada!');
        }
        
        // Voltar às configurações que funcionavam bem
        const detections = await faceapi
          .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions())
          .withFaceExpressions();
        
        if (detections && detections.length > 0) {
          const expressions = detections[0].expressions;
          const detection = detections[0];
          
          // Análise melhorada para detectar expressões sutis
          let emotionEntries = Object.entries(expressions);
          
          // AJUSTE ESPECIAL: Detectar tristeza sutil que o Face-API pode confundir com neutro
          const sadValue = (expressions as any).sad || 0;
          const neutralValue = (expressions as any).neutral || 0;
          const happyValue = (expressions as any).happy || 0;
          
          // Se há sinais de tristeza (mesmo baixos) e rosto não está claramente feliz
          if (sadValue > 0.1 && neutralValue > 0.4 && happyValue < 0.3) {
            // Boost na detecção de tristeza
            emotionEntries = emotionEntries.map(([emotion, value]) => {
              const numValue = Number(value);
              if (emotion === 'sad') return [emotion, Math.min(0.85, numValue * 3)];
              if (emotion === 'neutral') return [emotion, numValue * 0.6];
              return [emotion, numValue];
            });
            console.log('🔧 Ajuste aplicado: possível tristeza detectada');
          }
          
          // Ordenar novamente após ajustes
          emotionEntries.sort(([,a], [,b]) => Number(b) - Number(a));
          const primaryEmotion = emotionEntries[0];
          const secondaryEmotion = emotionEntries[1];
          
          // Traduzir para português
          const emotionTranslations: Record<string, string> = {
            'neutral': 'neutro',
            'happy': 'feliz',
            'sad': 'triste',
            'angry': 'bravo',
            'fearful': 'com medo',
            'disgusted': 'com nojo',
            'surprised': 'surpreso'
          };
          
          const primaryTranslated = emotionTranslations[primaryEmotion[0]] || primaryEmotion[0];
          const secondaryTranslated = emotionTranslations[secondaryEmotion[0]] || secondaryEmotion[0];
          
          // Determinar intensidade e descrição mais detalhada
          const confidence = Number(primaryEmotion[1]);
          let intensity = '';
          let description = '';
          
          if (confidence > 0.9) {
            intensity = 'muito intenso';
            description = `Expressão claramente ${primaryTranslated}`;
          } else if (confidence > 0.7) {
            intensity = 'moderado';
            description = `Predominantemente ${primaryTranslated}`;
          } else if (confidence > 0.5) {
            intensity = 'sutil';
            description = `Levemente ${primaryTranslated}`;
          } else {
            intensity = 'misto';
            description = `Entre ${primaryTranslated} e ${secondaryTranslated}`;
          }
          
          // Adicionar contexto sobre confiança da detecção
          const detectionScore = Number(detection.detection.score);
          const qualityInfo = detectionScore > 0.8 ? 'alta qualidade' : 
                             detectionScore > 0.5 ? 'boa qualidade' : 'detecção parcial';
          
          const expressionData: ExpressionData = {
            emotion: primaryTranslated,
            confidence: confidence,
            timestamp: new Date(),
            details: `${description} (${intensity}) - Detecção: ${qualityInfo}`
          };
          
          setCurrentExpression(primaryTranslated);
          setExpressions(prev => [expressionData, ...prev].slice(0, 10));
          
          // Callback para integração com sistema de voz
          if (onExpressionDetected) {
            onExpressionDetected(expressionData);
          }
          
          if (!isInstant) {
            console.log(`🎭 ANÁLISE REFINADA:`);
            console.log(`   Emoção principal: ${primaryTranslated} (${(confidence * 100).toFixed(1)}%)`);
            console.log(`   Emoção secundária: ${secondaryTranslated} (${(secondaryEmotion[1] * 100).toFixed(1)}%)`);
            console.log(`   Intensidade: ${intensity}`);
            console.log(`   Qualidade detecção: ${qualityInfo} (${(detectionScore * 100).toFixed(1)}%)`);
            console.log(`   Descrição: ${description}`);
            
            // Análise detalhada de todas as expressões
            console.log('📊 Análise completa das expressões:');
            Object.entries(expressions).forEach(([emotion, conf]) => {
              const translated = emotionTranslations[emotion] || emotion;
              const percentage = (conf * 100).toFixed(1);
              console.log(`   ${translated}: ${percentage}%`);
            });
          } else {
            console.log(`⚡ RESULTADO INSTANTÂNEO: ${primaryTranslated} (${(confidence * 100).toFixed(1)}%)`);
          }
          
          return expressionData;
        } else {
          console.log('👤 Nenhum rosto detectado no momento');
          setCurrentExpression('');
        }
      } else {
        console.log('⚠️ Modelos Face-api.js não carregados, tentando novamente...');
        loadFaceApiModels();
        return null;
      }
    } catch (error) {
      console.error('❌ Erro na análise Face-api.js:', error);
      return null;
    }
    
    return null;
  };

  const analyzeImageWithGemini = async (imageData: string, isInstant: boolean = false): Promise<ExpressionData | null> => {
    try {
      console.log('📸 Enviando imagem para Gemini AI...');
      
      const response = await fetch('/api/analyze-emotion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData })
      });
      
      if (response.ok) {
        const result = await response.json();
        
        const expressionData: ExpressionData = {
          emotion: result.emotion,
          confidence: result.confidence / 100, // Converter de 1-100 para 0-1
          timestamp: new Date(),
          details: `Gemini AI: ${result.emotion} - ${result.context || 'Análise facial precisa'}`
        };
        
        setCurrentExpression(result.emotion);
        setExpressions(prev => [expressionData, ...prev].slice(0, 10));
        
        // Callback para integração com sistema de voz
        if (onExpressionDetected) {
          onExpressionDetected(expressionData);
        }
        
        if (!isInstant) {
          console.log(`🎭 ANÁLISE GEMINI REAL:`);
          console.log(`   Emoção: ${result.emotion}`);
          console.log(`   Intensidade: ${result.intensity}/10`);
          console.log(`   Confiança: ${result.confidence}%`);
          console.log(`   Contexto: ${result.context}`);
          console.log(`   Sugestão: ${result.suggestions}`);
        } else {
          console.log(`⚡ GEMINI INSTANTÂNEO: ${result.emotion} (${result.intensity}/10 intensidade, ${result.confidence}% confiança)`);
        }
        
        return expressionData;
      } else {
        console.error('❌ Erro na API Gemini:', response.statusText);
        return null;
      }
    } catch (error) {
      console.error('❌ Erro na análise Gemini:', error);
      return null;
    }
  };

  const stopCamera = () => {
    stopAnalyzing();
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraState('off');
    setExpressions([]);
    setCurrentExpression('');
  };

  return (
    <div className="w-full max-w-lg mx-auto space-y-4">
      {/* Status - OCULTO */}
      {false && (
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className={`w-3 h-3 rounded-full ${
              cameraState === 'analyzing' ? 'bg-blue-500 animate-pulse' :
              cameraState === 'on' ? 'bg-green-500' : 
              cameraState === 'requesting' ? 'bg-yellow-500 animate-pulse' : 'bg-gray-500'
            }`}></div>
            <span className="text-white text-sm font-medium">
              {cameraState === 'analyzing' && '🔍 Analisando Expressões'}
              {cameraState === 'on' && '📹 Câmera Pronta'}
              {cameraState === 'requesting' && '🔄 Conectando...'}
              {cameraState === 'off' && '📷 Desligado'}
            </span>
          </div>
        </div>
      )}

      {/* Controles - REMOVIDOS, serão controlados pelo componente pai */}
      <div className="hidden">
        {/* Iniciar análise automaticamente quando a câmera estiver ligada */}
        {cameraState === 'on' && (() => {
          setTimeout(() => startAnalyzing(), 100);
          return null;
        })()}
      </div>

      {/* Expressão atual - OCULTO mas funcional */}
      {false && currentExpression && (
        <div className="bg-blue-900/30 border border-blue-500/50 rounded-lg p-3 text-center">
          <div className="text-2xl mb-1">🎭</div>
          <div className="text-blue-200 font-medium">
            Você está: <span className="text-white font-bold">{currentExpression}</span>
          </div>
        </div>
      )}

      {/* Vídeo - Formato Oval igual ao avatar do Jesus - Mobile Optimized */}
      <div className="relative flex justify-center mb-4">
        <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-600 p-1 shadow-2xl">
          <div className="relative w-full h-full rounded-full overflow-hidden bg-black">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              webkit-playsinline="true"
              className="w-full h-full object-cover -scale-x-100"
            />
            
            <canvas ref={canvasRef} className="hidden" />
            
            {/* Status "ANALISANDO" - OCULTO mas funcional */}
            {false && cameraState === 'analyzing' && (
              <div className="absolute top-3 left-3 bg-blue-500 text-white text-xs px-2 py-1 rounded-full font-bold animate-pulse">
                🔍 ANALISANDO
              </div>
            )}
            
            {cameraState === 'on' && (
              <div className="absolute top-3 left-3 bg-green-500 text-white text-xs px-2 py-1 rounded-full font-bold">
                ● PRONTO
              </div>
            )}
            
            {cameraState === 'off' && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center text-white">
                  <Eye className="w-16 h-16 mx-auto mb-3 opacity-30" />
                  <p className="text-lg font-medium opacity-70">Análise de Expressões</p>
                  <p className="text-sm opacity-50">Detecta: feliz, triste, surpreso, etc.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Log de expressões - OCULTO mas funcional */}
      {false && expressions.length > 0 && (
        <div className="bg-gray-900/50 rounded-lg p-3 max-h-48 overflow-y-auto">
          <h4 className="text-white font-medium mb-2 flex items-center gap-2">
            📊 Log de Expressões
          </h4>
          <div className="space-y-1">
            {expressions.map((expr, idx) => (
              <div key={idx} className="text-xs text-gray-300 bg-gray-800/50 p-2 rounded">
                <span className="text-blue-300">{expr.timestamp.toLocaleTimeString()}</span>
                {' - '}
                <span className="text-white font-medium">{expr.emotion}</span>
                {' '}
                <span className="text-green-400">({(expr.confidence * 100).toFixed(0)}%)</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}