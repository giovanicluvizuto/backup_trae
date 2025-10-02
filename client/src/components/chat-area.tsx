import { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bot, User, Mic, Settings, MoreVertical, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import ChatInput from "@/components/chat-input";
import { useSpeech } from "@/hooks/use-speech";
import type { Message } from "@shared/schema-sqlite";

interface ChatAreaProps {
  currentChatId: number | null;
  messages: Message[];
  onSendMessage: (content: string) => void;
  isConnected: boolean;
}

export default function ChatArea({
  currentChatId,
  messages,
  onSendMessage,
  isConnected,
}: ChatAreaProps) {
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { speak, isSupported: speechSupported } = useSpeech();

  const { data: chatMessages = [] } = useQuery({
    queryKey: ["/api/chats", currentChatId, "messages"],
    enabled: !!currentChatId,
  });

  const allMessages = currentChatId ? [...chatMessages, ...messages] : [];

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [allMessages]);

  const handleVoiceToggle = () => {
    setIsVoiceMode(!isVoiceMode);
  };

  const handleQuickAction = (action: string) => {
    const prompts: Record<string, string> = {
      "Sugestões": "Me dê algumas sugestões úteis para o meu dia.",
      "Programação": "Preciso de ajuda com programação. ",
      "Escrita": "Preciso de ajuda para escrever um texto. ",
    };
    
    onSendMessage(prompts[action] || `Preciso de ajuda com ${action.toLowerCase()}.`);
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Chat Header */}
      <div className="border-b border-slate-700 p-4 bg-slate-800/30 backdrop-filter backdrop-blur-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-br from-accent-color to-brand-500 rounded-full flex items-center justify-center">
              <Bot className="text-white h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-white">Assistente IA</h2>
              <div className="flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 typing-indicator' : 'bg-red-500'}`}></div>
                <span className={`text-sm ${isConnected ? 'text-emerald-400' : 'text-red-400'}`}>
                  {isConnected ? "Pronto para ajudar" : "Desconectado"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {speechSupported && (
              <Button
                variant="ghost"
                size="icon"
                onClick={handleVoiceToggle}
                className={`p-2 rounded-lg transition-colors ${
                  isVoiceMode 
                    ? "text-brand-500 bg-brand-500/20" 
                    : "text-slate-400 hover:text-white hover:bg-slate-700"
                }`}
              >
                <Mic className="h-4 w-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Chat Messages Area */}
      <ScrollArea className="flex-1 p-6" ref={scrollAreaRef}>
        <div className="max-w-4xl mx-auto space-y-6">
          {allMessages.length === 0 ? (
            /* Welcome Message */
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-gradient-to-br from-brand-500 to-accent-color rounded-full flex items-center justify-center mx-auto mb-4">
                <Sparkles className="text-white text-xl" />
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">
                Bem-vindo ao IntelliChat!
              </h3>
              <p className="text-slate-400">
                Sua assistente IA está pronta para ajudar. Faça uma pergunta ou comece uma conversa.
              </p>
            </div>
          ) : (
            allMessages.map((message, index) => (
              <div
                key={`${message.id}-${index}`}
                className={`flex items-start space-x-3 ${
                  message.sender === "user" ? "justify-end" : ""
                }`}
              >
                {message.sender === "ai" && (
                  <div className="w-8 h-8 bg-gradient-to-br from-accent-color to-brand-500 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                    <Bot className="text-white text-sm" />
                  </div>
                )}
                
                <div className="flex-1">
                  <div
                    className={`rounded-2xl p-4 max-w-3xl ${
                      message.sender === "user"
                        ? "chat-bubble-user ml-auto rounded-tr-lg"
                        : "chat-bubble-ai rounded-tl-lg"
                    }`}
                  >
                    <p className={`leading-relaxed ${
                      message.sender === "user" ? "text-white" : "text-slate-100"
                    }`}>
                      {message.content}
                    </p>
                  </div>
                  <p className={`text-xs text-slate-500 mt-2 ${
                    message.sender === "user" ? "mr-4 text-right" : "ml-4"
                  }`}>
                    {new Date(message.timestamp).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>

                {message.sender === "user" && (
                  <div className="w-8 h-8 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-white text-sm font-medium">JS</span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Chat Input Area */}
      <div className="border-t border-slate-700 p-4 bg-slate-800/30 backdrop-filter backdrop-blur-lg">
        <div className="max-w-4xl mx-auto">
          <ChatInput 
            onSendMessage={onSendMessage} 
            isVoiceMode={isVoiceMode}
            disabled={!isConnected}
          />

          {/* Quick Actions */}
          <div className="flex items-center justify-center space-x-4 mt-4">
            {["Sugestões", "Programação", "Escrita"].map((action) => (
              <Button
                key={action}
                variant="ghost"
                size="sm"
                onClick={() => handleQuickAction(action)}
                className="px-4 py-2 bg-slate-700/50 hover:bg-slate-700 rounded-lg text-sm text-slate-300 hover:text-white transition-colors"
              >
                {action === "Sugestões" && "💡"}
                {action === "Programação" && "💻"}
                {action === "Escrita" && "✍️"}
                <span className="ml-2">{action}</span>
              </Button>
            ))}
          </div>

          <p className="text-center text-xs text-slate-500 mt-3">
            🛡️ Suas conversas são privadas e seguras
          </p>
        </div>
      </div>
    </div>
  );
}
