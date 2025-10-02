import { Brain, Plus, Settings, Cog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Chat } from "@shared/schema-sqlite";

interface User {
  id: number;
  name: string;
  initials: string;
  username: string;
}

interface ChatSidebarProps {
  user?: User;
  chats: Chat[];
  currentChatId: number | null;
  onChatSelect: (chatId: number) => void;
  onNewChat: () => void;
}

export default function ChatSidebar({
  user,
  chats,
  currentChatId,
  onChatSelect,
  onNewChat,
}: ChatSidebarProps) {
  return (
    <div className="w-80 sidebar-gradient border-r border-slate-700 flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-slate-700">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 bg-gradient-to-br from-brand-500 to-accent-color rounded-xl flex items-center justify-center">
            <Brain className="text-white text-lg" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">IntelliChat</h1>
            <p className="text-sm text-slate-400">Sua IA Personalizada</p>
          </div>
        </div>

        {/* User Info */}
        {user && (
          <div className="flex items-center space-x-3 p-3 bg-slate-800/50 rounded-lg">
            <div className="w-8 h-8 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-full flex items-center justify-center">
              <span className="text-white text-sm font-medium">
                {user.initials}
              </span>
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-white">{user.name}</p>
              <div className="flex items-center space-x-1">
                <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                <span className="text-xs text-emerald-400">Online</span>
              </div>
            </div>
            <Button variant="ghost" size="icon" className="text-slate-400 hover:text-white">
              <Cog className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {/* Chat History */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide mb-3">
            Conversas Recentes
          </h3>

          {chats.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">
              Nenhuma conversa ainda
            </p>
          ) : (
            chats.map((chat) => (
              <div
                key={chat.id}
                onClick={() => onChatSelect(chat.id)}
                className={`p-3 rounded-lg cursor-pointer transition-colors border ${
                  currentChatId === chat.id
                    ? "bg-slate-800/50 border-brand-500/20"
                    : "bg-slate-800/30 hover:bg-slate-800/50 border-transparent hover:border-brand-500/20"
                }`}
              >
                <p className="text-sm font-medium text-white truncate">
                  {chat.title}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {new Date(chat.createdAt).toLocaleDateString("pt-BR")}
                </p>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* New Chat Button */}
      <div className="p-4 border-t border-slate-700">
        <Button
          onClick={onNewChat}
          className="w-full bg-gradient-to-r from-brand-500 to-accent-color hover:from-brand-600 hover:to-accent-600 text-white rounded-lg px-4 py-3 font-medium transition-all transform hover:scale-105"
        >
          <Plus className="mr-2 h-4 w-4" />
          Nova Conversa
        </Button>
      </div>
    </div>
  );
}
