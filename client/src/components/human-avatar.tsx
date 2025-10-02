import { useState, useEffect, useRef } from "react";
import avatarImage from "@assets/Js.jpg";

interface HumanAvatarProps {
  isAISpeaking: boolean;
  voiceMode: boolean;
  avatarImageUrl?: string;
}

export default function HumanAvatar({ 
  isAISpeaking, 
  voiceMode, 
  avatarImageUrl = avatarImage 
}: HumanAvatarProps) {
  const [mouthState, setMouthState] = useState(0);
  const [lipScale, setLipScale] = useState(1);
  const avatarRef = useRef<HTMLDivElement>(null);

  // Animação da boca baseada na fala da IA
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (isAISpeaking) {
      interval = setInterval(() => {
        setMouthState(prev => (prev + 1) % 3);
        setLipScale(1 + Math.random() * 0.3); // Varia entre 1 e 1.3
      }, 150);
    } else {
      setMouthState(0);
      setLipScale(1);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isAISpeaking]);

  return (
    <div className="flex flex-col items-center">
      {/* Container do Avatar */}
      <div className="relative mb-4">
        <div className="w-48 h-48 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-600 p-1 shadow-2xl">
          <div 
            ref={avatarRef}
            className="relative w-full h-full rounded-full overflow-hidden bg-white"
            style={{
              transform: isAISpeaking ? `scale(${1 + (mouthState * 0.02)})` : 'scale(1)',
              transition: 'transform 0.1s ease-out'
            }}
          >
            {/* Imagem do Avatar */}
            <img
              src={avatarImageUrl}
              alt="Avatar"
              className="w-full h-full object-cover"
            />
            
            {/* Máscara de deformação da boca - COORDENADAS CORRIGIDAS */}
            {isAISpeaking && (
              <div className="absolute inset-0 pointer-events-none">
                {/* Máscara que distorce a região dos lábios - POSIÇÃO CORRIGIDA */}
                <div 
                  className="absolute"
                  style={{
                    left: '50%',
                    top: '60%', // MOVIDO PARA CIMA - posição real da boca
                    width: '16%',
                    height: '6%',
                    background: `radial-gradient(ellipse at center, 
                      rgba(0,0,0,0.4) 0%, 
                      rgba(0,0,0,0.3) 30%, 
                      rgba(0,0,0,0.15) 60%, 
                      transparent 80%)`,
                    borderRadius: '50%',
                    transform: `translateX(-50%) translateY(-50%) 
                               scaleY(${1 + mouthState * 0.5}) 
                               scaleX(${1 + mouthState * 0.3})`,
                    transition: 'transform 0.1s ease-out',
                    mixBlendMode: 'multiply',
                  }}
                />
                
                {/* Deformação do lábio superior - POSIÇÃO CORRIGIDA */}
                <div 
                  className="absolute"
                  style={{
                    left: '50%',
                    top: '58%', // MOVIDO PARA CIMA - lábio superior real
                    width: '12%',
                    height: '2%',
                    background: `linear-gradient(to bottom, 
                      rgba(120,60,40,0.6) 0%, 
                      rgba(80,40,20,0.4) 50%, 
                      transparent 100%)`,
                    borderRadius: '50%',
                    transform: `translateX(-50%) translateY(-50%) 
                               scaleY(${0.8 + mouthState * 0.7}) 
                               scaleX(${1 + mouthState * 0.4})`,
                    transition: 'transform 0.12s ease-out',
                    mixBlendMode: 'overlay',
                  }}
                />
                
                {/* Deformação do lábio inferior - POSIÇÃO CORRIGIDA */}
                <div 
                  className="absolute"
                  style={{
                    left: '50%',
                    top: '62%', // MOVIDO PARA CIMA - lábio inferior real
                    width: '14%',
                    height: '3%',
                    background: `linear-gradient(to top, 
                      rgba(140,70,50,0.7) 0%, 
                      rgba(100,50,30,0.5) 60%, 
                      transparent 100%)`,
                    borderRadius: '50%',
                    transform: `translateX(-50%) translateY(-50%) 
                               scaleY(${1 + mouthState * 1.0}) 
                               scaleX(${1 + mouthState * 0.5})`,
                    transition: 'transform 0.15s ease-out',
                    mixBlendMode: 'overlay',
                  }}
                />
                
                {/* Sombra interna da boca aberta - POSIÇÃO CORRIGIDA */}
                <div 
                  className="absolute"
                  style={{
                    left: '50%',
                    top: '60%', // MOVIDO PARA CIMA - centro da boca real
                    width: '5%',
                    height: `${1 + mouthState * 2.5}%`,
                    background: 'rgba(0,0,0,0.8)',
                    borderRadius: '50%',
                    transform: `translateX(-50%) translateY(-50%) 
                               scaleY(${1 + mouthState * 0.7})`,
                    transition: 'transform 0.1s ease-out',
                    mixBlendMode: 'multiply',
                  }}
                />
              </div>
            )}
          </div>
        </div>
        
        {/* Status Indicator */}
        <div className={`absolute -bottom-2 -right-2 w-8 h-8 rounded-full border-4 border-white shadow-lg transition-all duration-300 ${
          isAISpeaking 
            ? 'bg-red-500 animate-pulse' 
            : voiceMode 
              ? 'bg-green-500' 
              : 'bg-gray-400'
        }`}></div>
        
        {/* Ondas sonoras quando falando */}
        {isAISpeaking && (
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute inset-0 rounded-full border-2 border-blue-400 opacity-30 animate-ping"></div>
            <div className="absolute inset-4 rounded-full border-2 border-purple-400 opacity-40 animate-ping"></div>
            <div className="absolute inset-8 rounded-full border-2 border-pink-400 opacity-50 animate-ping"></div>
          </div>
        )}
      </div>

      {/* Info do Avatar */}
      <div className="text-center">
        <h3 className="text-lg font-bold text-white mb-1">Psicólogo IA</h3>
        <p className="text-sm text-slate-300">
          {isAISpeaking 
            ? '🗣️ Falando com você...' 
            : voiceMode 
              ? '👂 Escutando atentamente' 
              : '💭 Pensando...'
          }
        </p>
      </div>

      {/* Visualizador de áudio */}
      {isAISpeaking && (
        <div className="flex justify-center items-end space-x-1 h-6 mt-3">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="w-2 bg-gradient-to-t from-blue-500 to-purple-500 rounded-full"
              style={{
                height: `${12 + Math.sin((mouthState + i) * 0.8) * 8}px`,
                animation: `pulse 0.3s ease-in-out infinite`,
                animationDelay: `${i * 0.1}s`
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}