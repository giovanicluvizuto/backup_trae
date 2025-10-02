import { useState, useEffect, useRef, useCallback } from "react";
import { Volume2, VolumeX, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AvatarSpeakerProps {
  isAISpeaking: boolean;
  voiceMode: boolean;
  onToggleVoice: () => void;
}

interface FacialFeatures {
  mouthOpenness: number;
  eyeBlink: number;
  headTilt: number;
}

export default function AvatarSpeaker({ 
  isAISpeaking, 
  voiceMode,
  onToggleVoice 
}: AvatarSpeakerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number>();
  
  const [facialFeatures, setFacialFeatures] = useState<FacialFeatures>({
    mouthOpenness: 0,
    eyeBlink: 0,
    headTilt: 0
  });

  const [avatarVisible, setAvatarVisible] = useState(true);

  // Função para desenhar o avatar
  const drawAvatar = useCallback((ctx: CanvasRenderingContext2D, features: FacialFeatures) => {
    const canvas = ctx.canvas;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    
    // Limpar canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Fundo com gradiente
    const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, canvas.width);
    gradient.addColorStop(0, 'rgba(59, 130, 246, 0.1)');
    gradient.addColorStop(1, 'rgba(147, 51, 234, 0.05)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Aplicar rotação da cabeça
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(features.headTilt * 0.05);
    ctx.translate(-centerX, -centerY);
    
    // Corpo/Ombros
    ctx.fillStyle = '#1976D2';
    ctx.beginPath();
    ctx.ellipse(centerX, canvas.height - 15, 60, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Pescoço
    ctx.fillStyle = '#F4C2A1';
    ctx.fillRect(centerX - 10, centerY + 40, 20, 30);
    
    // Cabeça
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, 45, 55, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#F4C2A1';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // Cabelo
    ctx.fillStyle = '#8B4513';
    ctx.beginPath();
    ctx.ellipse(centerX, centerY - 20, 50, 30, 0, 0, Math.PI);
    ctx.fill();
    
    // Olhos
    const eyeY = centerY - 8;
    const eyeBlink = features.eyeBlink;
    
    // Olho esquerdo
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.ellipse(centerX - 15, eyeY, 8, 5 * (1 - eyeBlink), 0, 0, Math.PI * 2);
    ctx.fill();
    
    if (eyeBlink < 0.8) {
      ctx.fillStyle = '#2E7D32';
      ctx.beginPath();
      ctx.ellipse(centerX - 15, eyeY, 4, 4 * (1 - eyeBlink), 0, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = 'black';
      ctx.beginPath();
      ctx.ellipse(centerX - 15, eyeY, 2, 2 * (1 - eyeBlink), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Olho direito
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.ellipse(centerX + 15, eyeY, 8, 5 * (1 - eyeBlink), 0, 0, Math.PI * 2);
    ctx.fill();
    
    if (eyeBlink < 0.8) {
      ctx.fillStyle = '#2E7D32';
      ctx.beginPath();
      ctx.ellipse(centerX + 15, eyeY, 4, 4 * (1 - eyeBlink), 0, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.fillStyle = 'black';
      ctx.beginPath();
      ctx.ellipse(centerX + 15, eyeY, 2, 2 * (1 - eyeBlink), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Sobrancelhas
    ctx.strokeStyle = '#8B4513';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    
    ctx.beginPath();
    ctx.moveTo(centerX - 20, eyeY - 10);
    ctx.lineTo(centerX - 8, eyeY - 8);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(centerX + 8, eyeY - 8);
    ctx.lineTo(centerX + 20, eyeY - 10);
    ctx.stroke();
    
    // Nariz
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY + 3);
    ctx.lineTo(centerX - 2, centerY + 10);
    ctx.moveTo(centerX, centerY + 10);
    ctx.lineTo(centerX + 2, centerY + 10);
    ctx.stroke();
    
    // Boca com sincronização labial
    const mouthY = centerY + 20;
    const mouthWidth = 15 + (features.mouthOpenness * 10);
    const mouthHeight = 3 + (features.mouthOpenness * 10);
    
    ctx.fillStyle = isAISpeaking ? '#FF6B6B' : '#FF8E8E';
    ctx.beginPath();
    ctx.ellipse(centerX, mouthY, mouthWidth, mouthHeight, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Dentes quando falando
    if (features.mouthOpenness > 0.3) {
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.ellipse(centerX, mouthY - 1, mouthWidth * 0.7, mouthHeight * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Contorno da boca
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(centerX, mouthY, mouthWidth, mouthHeight, 0, 0, Math.PI * 2);
    ctx.stroke();
    
    // Efeito de ondas sonoras quando falando
    if (isAISpeaking && features.mouthOpenness > 0.1) {
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.5)';
      ctx.lineWidth = 2;
      
      for (let i = 1; i <= 3; i++) {
        const radius = 60 + (i * 12) + (features.mouthOpenness * 6);
        const alpha = 0.5 - (i * 0.12);
        ctx.strokeStyle = `rgba(59, 130, 246, ${alpha})`;
        
        ctx.beginPath();
        ctx.arc(centerX, mouthY, radius, Math.PI * 0.75, Math.PI * 0.25);
        ctx.stroke();
      }
    }
    
    ctx.restore();
  }, [isAISpeaking]);

  // Animação principal
  const animate = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !avatarVisible) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Atualizar características faciais
    setFacialFeatures(prev => {
      let newFeatures = { ...prev };
      
      if (isAISpeaking) {
        // Sincronização labial simples baseada em tempo
        const time = Date.now() * 0.01;
        const intensity = (Math.sin(time) + 1) * 0.5; // 0 a 1
        newFeatures.mouthOpenness = 0.2 + (intensity * 0.4);
        
        // Movimento sutil da cabeça
        newFeatures.headTilt = Math.sin(Date.now() * 0.002) * 0.3;
      } else {
        // Retornar ao estado neutro
        newFeatures.mouthOpenness = Math.max(0, prev.mouthOpenness - 0.03);
        newFeatures.headTilt = prev.headTilt * 0.95;
      }
      
      // Piscar natural
      if (Math.random() < 0.003) {
        newFeatures.eyeBlink = 1;
      } else if (prev.eyeBlink > 0) {
        newFeatures.eyeBlink = Math.max(0, prev.eyeBlink - 0.15);
      }
      
      return newFeatures;
    });
    
    drawAvatar(ctx, facialFeatures);
    animationFrameRef.current = requestAnimationFrame(animate);
  }, [drawAvatar, facialFeatures, isAISpeaking, avatarVisible]);

  // Inicializar canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
    }
    
    animate();
    
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [animate]);

  return (
    <div className="flex flex-col items-center space-y-4 p-6 bg-gradient-to-br from-slate-900/50 to-slate-800/50 rounded-2xl border border-slate-700">
      {/* Avatar Canvas */}
      <div className="relative">
        {avatarVisible && (
          <canvas
            ref={canvasRef}
            width={240}
            height={240}
            className="w-52 h-52 rounded-full border-4 border-blue-500 shadow-2xl"
            style={{ 
              background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
            }}
          />
        )}
        
        {!avatarVisible && (
          <div className="w-52 h-52 rounded-full border-4 border-slate-600 bg-slate-800 flex items-center justify-center">
            <p className="text-slate-400 text-sm">Avatar oculto</p>
          </div>
        )}
        
        {/* Status indicator */}
        <div className={`absolute bottom-2 right-2 w-4 h-4 rounded-full border-2 border-white shadow-lg transition-all duration-300 ${
          isAISpeaking 
            ? 'bg-red-500 animate-pulse' 
            : voiceMode 
              ? 'bg-green-500' 
              : 'bg-gray-400'
        }`} />
      </div>
      
      {/* Avatar Info */}
      <div className="text-center space-y-2">
        <h3 className="text-lg font-bold text-white">IntelliAssistente</h3>
        <p className="text-sm text-slate-400">
          {isAISpeaking 
            ? '🗣️ Falando...' 
            : voiceMode 
              ? '🎧 Pronto para conversar' 
              : '💬 Modo texto'
          }
        </p>
      </div>
      
      {/* Controls */}
      <div className="flex items-center space-x-3">
        <Button
          onClick={onToggleVoice}
          variant={voiceMode ? "default" : "outline"}
          size="sm"
          className={`transition-all duration-300 ${
            voiceMode 
              ? 'bg-blue-600 hover:bg-blue-700 text-white' 
              : 'border-slate-600 text-slate-400 hover:text-white hover:border-slate-500'
          }`}
        >
          {voiceMode ? <Volume2 className="w-4 h-4 mr-2" /> : <VolumeX className="w-4 h-4 mr-2" />}
          {voiceMode ? 'Voz Ativa' : 'Ativar Voz'}
        </Button>
        
        <Button
          onClick={() => setAvatarVisible(!avatarVisible)}
          variant="outline"
          size="sm"
          className="border-slate-600 text-slate-400 hover:text-white hover:border-slate-500"
        >
          {avatarVisible ? <Eye className="w-4 h-4 mr-2" /> : <EyeOff className="w-4 h-4 mr-2" />}
          {avatarVisible ? 'Ocultar' : 'Mostrar'}
        </Button>
      </div>
    </div>
  );
}