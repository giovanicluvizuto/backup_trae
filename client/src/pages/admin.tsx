import { useState, useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Edit, Trash2, Copy, Video, Play, Star, StarOff, Upload, Save, X, Globe, Languages, Zap } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useI18n } from '@/lib/i18n';

interface Character {
  id: string;
  characterName: string;
  shortDescription: string;
  prompt: string;
  voiceId: string;
  language: 'pt-BR' | 'en-US' | 'es-ES' | 'fr-FR' | 'it-IT';
  videoUrl?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface VoicesByLanguage {
  voicesByLanguage: Record<string, {
    label: string;
    voices: string[];
    previewText: string;
  }>;
  voices: string[];
}

export default function AdminPage() {
  const { toast } = useToast();
  const { t, currentLanguage, setLanguage } = useI18n();
  const [adminToken, setAdminToken] = useState(localStorage.getItem('admin_token') || '');
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('admin_token'));
  const [selectedTab, setSelectedTab] = useState("characters");
  const [editingCharacter, setEditingCharacter] = useState<Character | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Translation system state
  const [selectedTranslationLanguage, setSelectedTranslationLanguage] = useState('en-US');
  const [isAutoTranslating, setIsAutoTranslating] = useState(false);

  // Form state for creating/editing characters
  const [formData, setFormData] = useState({
    characterName: '',
    shortDescription: '',
    prompt: '',
    voiceId: 'echo',
    language: 'pt-BR' as 'pt-BR' | 'en-US' | 'es-ES' | 'fr-FR' | 'it-IT',
    videoFile: null as File | null
  });

  // Authentication helper
  const authenticateAdmin = () => {
    if (!adminToken.trim()) {
      toast({
        title: "❌ Token requerido",
        description: "Digite o token de administrador",
        variant: "destructive",
      });
      return;
    }
    localStorage.setItem('admin_token', adminToken);
    setIsAuthenticated(true);
    toast({
      title: "✅ Autenticado",
      description: "Acesso ao admin autorizado",
    });
  };

  // Get all characters
  const { data: charactersData, isLoading: loadingCharacters } = useQuery({
    queryKey: ['/api/characters'],
    enabled: isAuthenticated
  });

  // Get available voices
  const { data: voicesData } = useQuery({
    queryKey: ['/api/voices'],
    select: (data: VoicesByLanguage) => data
  });

  const characters = charactersData || [];
  const voicesByLanguage = voicesData?.voicesByLanguage || {};
  const allVoices = voicesData?.voices || [];

  const activeCharacter = characters.find(char => char.isActive);
  
  // Get voices for selected language
  const availableVoices = voicesByLanguage[formData.language]?.voices || [];

  // Create character mutation
  const createCharacterMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest('/api/characters', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    onSuccess: (newCharacter) => {
      queryClient.invalidateQueries({ queryKey: ['/api/characters'] });
      toast({
        title: "✅ Personagem criado!",
        description: `${newCharacter.characterName} foi criado com sucesso.`
      });
      setShowCreateDialog(false);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "❌ Erro ao criar personagem",
        description: error.message || "Erro interno do servidor",
        variant: "destructive"
      });
    }
  });

  // Update character mutation
  const updateCharacterMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string, data: any }) => {
      return apiRequest(`/api/characters/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data)
      });
    },
    onSuccess: (updatedCharacter) => {
      queryClient.invalidateQueries({ queryKey: ['/api/characters'] });
      toast({
        title: "✅ Personagem atualizado!",
        description: `${updatedCharacter.characterName} foi atualizado com sucesso.`
      });
      setShowEditDialog(false);
      setEditingCharacter(null);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "❌ Erro ao atualizar personagem",
        description: error.message || "Erro interno do servidor",
        variant: "destructive"
      });
    }
  });

  // Activate character mutation
  const activateCharacterMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/characters/${id}/activate`, {
        method: 'POST'
      });
    },
    onSuccess: (activatedCharacter) => {
      queryClient.invalidateQueries({ queryKey: ['/api/characters'] });
      toast({
        title: "✅ Personagem ativado!",
        description: `${activatedCharacter.characterName} agora está ativo.`
      });
    },
    onError: (error: any) => {
      toast({
        title: "❌ Erro ao ativar personagem",
        description: error.message || "Erro interno do servidor",
        variant: "destructive"
      });
    }
  });

  // Delete character mutation
  const deleteCharacterMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/characters/${id}`, {
        method: 'DELETE'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/characters'] });
      toast({
        title: "✅ Personagem deletado!",
        description: "Personagem foi removido com sucesso."
      });
    },
    onError: (error: any) => {
      toast({
        title: "❌ Erro ao deletar personagem",
        description: error.message || "Erro interno do servidor",
        variant: "destructive"
      });
    }
  });

  // Duplicate character mutation
  const duplicateCharacterMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/characters/${id}/duplicate`, {
        method: 'POST'
      });
    },
    onSuccess: (duplicatedCharacter) => {
      queryClient.invalidateQueries({ queryKey: ['/api/characters'] });
      toast({
        title: "✅ Personagem duplicado!",
        description: `${duplicatedCharacter.characterName} foi criado como cópia.`
      });
    },
    onError: (error: any) => {
      toast({
        title: "❌ Erro ao duplicar personagem",
        description: error.message || "Erro interno do servidor",
        variant: "destructive"
      });
    }
  });

  // Upload video mutation
  const uploadVideoMutation = useMutation({
    mutationFn: async ({ id, videoFile }: { id: string, videoFile: File }) => {
      const formData = new FormData();
      formData.append('video', videoFile);

      return fetch(`/api/characters/${id}/video`, {
        method: 'POST',
        body: formData,
        headers: {
          'x-admin-token': localStorage.getItem('admin_token') || ''
        }
      }).then(res => {
        if (!res.ok) throw new Error('Falha no upload');
        return res.json();
      });
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['/api/characters'] });
      toast({
        title: "✅ Vídeo enviado!",
        description: "Vídeo do personagem foi atualizado com sucesso."
      });
    },
    onError: (error: any) => {
      toast({
        title: "❌ Erro no upload do vídeo",
        description: error.message || "Erro interno do servidor",
        variant: "destructive"
      });
    }
  });

  // Voice preview mutation
  const voicePreviewMutation = useMutation({
    mutationFn: async ({ voiceId, text }: { voiceId: string, text?: string }) => {
      const response = await fetch('/api/voice/preview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': localStorage.getItem('admin_token') || ''
        },
        body: JSON.stringify({ voiceId, text })
      });

      if (!response.ok) {
        throw new Error('Falha na geração do preview de voz');
      }

      return response.blob();
    },
    onSuccess: (audioBlob) => {
      const audioUrl = URL.createObjectURL(audioBlob);
      if (audioRef.current) {
        audioRef.current.src = audioUrl;
        audioRef.current.play();
        setIsPlayingPreview(true);
        
        audioRef.current.onended = () => {
          setIsPlayingPreview(false);
          URL.revokeObjectURL(audioUrl);
        };
      }
    },
    onError: (error: any) => {
      toast({
        title: "❌ Erro no preview de voz",
        description: error.message || "Erro interno do servidor",
        variant: "destructive"
      });
      setIsPlayingPreview(false);
    }
  });

  // Translation mutations
  const autoTranslateMutation = useMutation({
    mutationFn: async ({ targetLang, keys }: { targetLang: string, keys: string[] }) => {
      return apiRequest('/api/i18n/translate', {
        method: 'POST',
        body: JSON.stringify({ targetLang, keys }),
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': localStorage.getItem('admin_token') || ''
        }
      });
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['/api/i18n', selectedTranslationLanguage] });
      queryClient.invalidateQueries({ queryKey: ['/api/i18n', 'pt-BR'] });
      toast({
        title: "✅ Tradução automática concluída!",
        description: `${result.totalTranslated} textos traduzidos para ${selectedTranslationLanguage}.`
      });
      setIsAutoTranslating(false);
    },
    onError: (error: any) => {
      toast({
        title: "❌ Erro na tradução automática",
        description: error.message || "Erro interno do servidor",
        variant: "destructive"
      });
      setIsAutoTranslating(false);
    }
  });

  const updateTranslationsMutation = useMutation({
    mutationFn: async ({ language, translations }: { language: string, translations: any }) => {
      return apiRequest(`/api/i18n/${language}`, {
        method: 'PATCH',
        body: JSON.stringify({ translations })
      });
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['/api/i18n', result.language] });
      queryClient.invalidateQueries({ queryKey: ['/api/i18n', 'pt-BR'] });
      toast({
        title: "✅ Traduções salvas!",
        description: "Traduções foram atualizadas com sucesso."
      });
    },
    onError: (error: any) => {
      toast({
        title: "❌ Erro ao salvar traduções",
        description: error.message || "Erro interno do servidor",
        variant: "destructive"
      });
    }
  });

  // Fetch available translation keys from Portuguese base
  const { data: baseTranslations } = useQuery({
    queryKey: ['/api/i18n', 'pt-BR'],
    select: (data: any) => data.translations || {},
    enabled: isAuthenticated
  });

  const resetForm = () => {
    setFormData({
      characterName: '',
      shortDescription: '',
      prompt: '',
      voiceId: 'echo',
      language: 'pt-BR' as 'pt-BR' | 'en-US' | 'es-ES' | 'fr-FR' | 'it-IT',
      videoFile: null
    });
  };

  const openCreateDialog = () => {
    resetForm();
    setShowCreateDialog(true);
  };

  const openEditDialog = (character: Character) => {
    setEditingCharacter(character);
    setFormData({
      characterName: character.characterName,
      shortDescription: character.shortDescription,
      prompt: character.prompt,
      voiceId: character.voiceId,
      language: character.language || 'pt-BR',
      videoFile: null
    });
    setShowEditDialog(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.characterName.trim() || !formData.prompt.trim()) {
      toast({
        title: "❌ Campos obrigatórios",
        description: "Nome e prompt são obrigatórios",
        variant: "destructive"
      });
      return;
    }

    createCharacterMutation.mutate({
      characterName: formData.characterName,
      shortDescription: formData.shortDescription,
      prompt: formData.prompt,
      voiceId: formData.voiceId,
      language: formData.language
    });
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCharacter || !formData.characterName.trim() || !formData.prompt.trim()) {
      toast({
        title: "❌ Campos obrigatórios",
        description: "Nome e prompt são obrigatórios",
        variant: "destructive"
      });
      return;
    }

    updateCharacterMutation.mutate({
      id: editingCharacter.id,
      data: {
        characterName: formData.characterName,
        shortDescription: formData.shortDescription,
        prompt: formData.prompt,
        voiceId: formData.voiceId,
        language: formData.language
      }
    });
  };

  const handleVideoUpload = (character: Character) => {
    if (videoInputRef.current) {
      videoInputRef.current.onchange = (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) {
          uploadVideoMutation.mutate({ id: character.id, videoFile: file });
        }
      };
      videoInputRef.current.click();
    }
  };

  const handleVoicePreview = (voiceId: string) => {
    if (isPlayingPreview) return;
    
    const sampleText = voicesByLanguage[formData.language]?.previewText || "Olá! Este é um teste da minha voz.";
    setIsPlayingPreview(true);
    voicePreviewMutation.mutate({ voiceId, text: sampleText });
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Admin - Jesus IA</CardTitle>
            <CardDescription>Digite o token de administrador para continuar</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="adminToken">Token de Administrador</Label>
              <Input
                id="adminToken"
                type="password"
                value={adminToken}
                onChange={(e) => setAdminToken(e.target.value)}
                placeholder="Digite seu token aqui..."
                onKeyPress={(e) => e.key === 'Enter' && authenticateAdmin()}
                data-testid="input-admin-token"
              />
            </div>
            <Button 
              onClick={authenticateAdmin}
              className="w-full"
              data-testid="button-authenticate"
            >
              Entrar no Admin
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loadingCharacters) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-muted-foreground">Carregando personagens...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-8 px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Admin - Jesus IA</h1>
          <p className="text-muted-foreground mt-2">
            Gerencie seus personagens de IA e configurações
          </p>
        </div>

        <Tabs value={selectedTab} onValueChange={setSelectedTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="characters">
              <Star className="w-4 h-4 mr-2" />
              Personagens ({characters.length})
            </TabsTrigger>
            <TabsTrigger value="translations">
              <Languages className="w-4 h-4 mr-2" />
              Tradução do Sistema
            </TabsTrigger>
          </TabsList>

          <TabsContent value="characters" className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-xl font-semibold">Gerenciar Personagens</h2>
                <p className="text-muted-foreground">
                  {activeCharacter ? (
                    <>Personagem ativo: <strong>{activeCharacter.characterName}</strong></>
                  ) : (
                    "Nenhum personagem ativo"
                  )}
                </p>
              </div>
              <Button 
                onClick={openCreateDialog}
                data-testid="button-create-character"
              >
                <Plus className="w-4 h-4 mr-2" />
                Novo Personagem
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {characters.map((character) => (
                <Card 
                  key={character.id} 
                  className={`relative ${character.isActive ? 'ring-2 ring-primary' : ''}`}
                  data-testid={`card-character-${character.id}`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">{character.characterName}</CardTitle>
                        <CardDescription className="text-sm">
                          {character.shortDescription || "Sem descrição"}
                        </CardDescription>
                      </div>
                      {character.isActive && (
                        <Badge variant="default" className="ml-2">
                          <Star className="w-3 h-3 mr-1" />
                          Ativo
                        </Badge>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="text-sm text-muted-foreground">
                      <div><strong>Voz:</strong> {character.voiceId}</div>
                      <div className="flex items-center gap-2">
                        <strong>Preview:</strong>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleVoicePreview(character.voiceId)}
                          disabled={isPlayingPreview}
                          data-testid={`button-preview-voice-${character.id}`}
                        >
                          <Play className="w-3 h-3" />
                        </Button>
                      </div>
                      <div><strong>Criado:</strong> {new Date(character.createdAt).toLocaleDateString('pt-BR')}</div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditDialog(character)}
                        data-testid={`button-edit-${character.id}`}
                      >
                        <Edit className="w-3 h-3 mr-1" />
                        Editar
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleVideoUpload(character)}
                        disabled={uploadVideoMutation.isPending}
                        data-testid={`button-upload-video-${character.id}`}
                      >
                        <Video className="w-3 h-3 mr-1" />
                        Vídeo
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => duplicateCharacterMutation.mutate(character.id)}
                        disabled={duplicateCharacterMutation.isPending}
                        data-testid={`button-duplicate-${character.id}`}
                      >
                        <Copy className="w-3 h-3 mr-1" />
                        Duplicar
                      </Button>

                      {!character.isActive && (
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => activateCharacterMutation.mutate(character.id)}
                          disabled={activateCharacterMutation.isPending}
                          data-testid={`button-activate-${character.id}`}
                        >
                          <StarOff className="w-3 h-3 mr-1" />
                          Ativar
                        </Button>
                      )}

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={character.isActive || deleteCharacterMutation.isPending}
                            data-testid={`button-delete-${character.id}`}
                          >
                            <Trash2 className="w-3 h-3 mr-1" />
                            Deletar
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
                            <AlertDialogDescription>
                              Tem certeza que deseja deletar "{character.characterName}"? 
                              Esta ação não pode ser desfeita.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction 
                              onClick={() => deleteCharacterMutation.mutate(character.id)}
                              className="bg-destructive text-destructive-foreground"
                            >
                              Deletar
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>

                    {character.videoUrl && (
                      <div className="pt-2 border-t">
                        <video
                          src={character.videoUrl}
                          className="w-full h-20 object-cover rounded"
                          muted
                          playsInline
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Translation System Tab */}
          <TabsContent value="translations" className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-xl font-semibold">Tradução do Sistema Completo</h2>
                <p className="text-muted-foreground">
                  Traduza toda a interface do sistema para diferentes idiomas
                </p>
              </div>
              <Badge variant="outline" className="text-sm">
                <Globe className="w-4 h-4 mr-1" />
                Idioma atual: {currentLanguage}
              </Badge>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Languages className="w-5 h-5" />
                  Auto-Tradução com IA
                </CardTitle>
                <CardDescription>
                  Use OpenAI para traduzir automaticamente todas as chaves do sistema para um novo idioma
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="target-language">Idioma de Destino</Label>
                    <Select
                      value={selectedTranslationLanguage}
                      onValueChange={setSelectedTranslationLanguage}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en-US">🇺🇸 English (US)</SelectItem>
                        <SelectItem value="es-ES">🇪🇸 Español</SelectItem>
                        <SelectItem value="fr-FR">🇫🇷 Français</SelectItem>
                        <SelectItem value="it-IT">🇮🇹 Italiano</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="flex items-end">
                    <Button
                      onClick={() => {
                        setIsAutoTranslating(true);
                        const allKeys = Object.keys(baseTranslations || {});
                        autoTranslateMutation.mutate({
                          targetLang: selectedTranslationLanguage,
                          keys: allKeys
                        });
                      }}
                      disabled={isAutoTranslating || !baseTranslations}
                      className="w-full"
                    >
                      {isAutoTranslating ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Traduzindo...
                        </>
                      ) : (
                        <>
                          <Zap className="w-4 h-4 mr-2" />
                          Traduzir Sistema Completo
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg">
                  <div className="flex items-start gap-3">
                    <Zap className="w-5 h-5 text-blue-500 mt-0.5" />
                    <div>
                      <h4 className="font-medium text-blue-900 dark:text-blue-100">
                        Como funciona a Auto-Tradução
                      </h4>
                      <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                        O sistema usa OpenAI para traduzir automaticamente todos os {Object.keys(baseTranslations || {}).length} textos da interface. 
                        Mantém emojis, placeholders e formatação originais.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Status das Traduções</CardTitle>
                <CardDescription>
                  Visualize e gerencie idiomas disponíveis no sistema
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Card className="border-green-200 bg-green-50 dark:bg-green-950">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center">
                          <span className="text-white font-semibold text-sm">PT</span>
                        </div>
                        <div>
                          <h4 className="font-medium">Português (BR)</h4>
                          <p className="text-sm text-muted-foreground">Base • {Object.keys(baseTranslations || {}).length} chaves</p>
                        </div>
                      </div>
                      <Badge variant="outline" className="mt-3 bg-green-100 text-green-800 border-green-300">
                        Idioma Principal
                      </Badge>
                    </CardContent>
                  </Card>

                  {['en-US', 'es-ES', 'fr-FR', 'it-IT'].map((lang) => {
                    const languageNames = {
                      'en-US': { name: 'English (US)', flag: '🇺🇸', short: 'EN' },
                      'es-ES': { name: 'Español', flag: '🇪🇸', short: 'ES' },
                      'fr-FR': { name: 'Français', flag: '🇫🇷', short: 'FR' },
                      'it-IT': { name: 'Italiano', flag: '🇮🇹', short: 'IT' }
                    };
                    
                    const langData = languageNames[lang as keyof typeof languageNames];
                    
                    return (
                      <Card key={lang} className="border-gray-200">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gray-500 flex items-center justify-center">
                              <span className="text-white font-semibold text-sm">{langData.short}</span>
                            </div>
                            <div>
                              <h4 className="font-medium">{langData.name}</h4>
                              <p className="text-sm text-muted-foreground">Disponível para tradução</p>
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="mt-3 w-full"
                            onClick={() => {
                              setSelectedTranslationLanguage(lang);
                              setLanguage(lang);
                            }}
                          >
                            <Globe className="w-4 h-4 mr-2" />
                            Visualizar/Testar
                          </Button>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Create Character Dialog */}
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>Criar Novo Personagem</DialogTitle>
              <DialogDescription>
                Configure um novo personagem de IA com personalidade própria.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <Label htmlFor="characterName">Nome do Personagem *</Label>
                <Input
                  id="characterName"
                  value={formData.characterName}
                  onChange={(e) => setFormData({...formData, characterName: e.target.value})}
                  placeholder="Ex: Jesus IA"
                  required
                  data-testid="input-character-name"
                />
              </div>

              <div>
                <Label htmlFor="shortDescription">Descrição Curta</Label>
                <Input
                  id="shortDescription"
                  value={formData.shortDescription}
                  onChange={(e) => setFormData({...formData, shortDescription: e.target.value})}
                  placeholder="Ex: Conversa em tempo real com amigo Jesus"
                  data-testid="input-short-description"
                />
              </div>

              <div>
                <Label htmlFor="language">Idioma</Label>
                <Select
                  value={formData.language}
                  onValueChange={(value: any) => {
                    setFormData({...formData, language: value, voiceId: voicesByLanguage[value]?.voices[0] || 'echo'})
                  }}
                >
                  <SelectTrigger data-testid="select-language">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(voicesByLanguage).map(([code, data]) => (
                      <SelectItem key={code} value={code}>
                        {data.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="voiceId">Voz</Label>
                <div className="flex gap-2">
                  <Select
                    value={formData.voiceId}
                    onValueChange={(value) => setFormData({...formData, voiceId: value})}
                  >
                    <SelectTrigger data-testid="select-voice">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {availableVoices.map((voice: string) => (
                        <SelectItem key={voice} value={voice}>
                          {voice}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleVoicePreview(formData.voiceId)}
                    disabled={isPlayingPreview}
                    data-testid="button-preview-voice-form"
                  >
                    <Play className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div>
                <Label htmlFor="prompt">Prompt do Personagem *</Label>
                <Textarea
                  id="prompt"
                  value={formData.prompt}
                  onChange={(e) => setFormData({...formData, prompt: e.target.value})}
                  placeholder="Descreva a personalidade, objetivos e regras do seu personagem..."
                  rows={10}
                  required
                  data-testid="textarea-prompt"
                />
              </div>

              <DialogFooter>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setShowCreateDialog(false)}
                >
                  <X className="w-4 h-4 mr-2" />
                  Cancelar
                </Button>
                <Button 
                  type="submit"
                  disabled={createCharacterMutation.isPending}
                  data-testid="button-create-submit"
                >
                  {createCharacterMutation.isPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Criar Personagem
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Character Dialog */}
        <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>Editar Personagem</DialogTitle>
              <DialogDescription>
                Modifique as configurações do personagem selecionado.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <Label htmlFor="editCharacterName">Nome do Personagem *</Label>
                <Input
                  id="editCharacterName"
                  value={formData.characterName}
                  onChange={(e) => setFormData({...formData, characterName: e.target.value})}
                  placeholder="Ex: Jesus IA"
                  required
                  data-testid="input-edit-character-name"
                />
              </div>

              <div>
                <Label htmlFor="editShortDescription">Descrição Curta</Label>
                <Input
                  id="editShortDescription"
                  value={formData.shortDescription}
                  onChange={(e) => setFormData({...formData, shortDescription: e.target.value})}
                  placeholder="Ex: Conversa em tempo real com amigo Jesus"
                  data-testid="input-edit-short-description"
                />
              </div>

              <div>
                <Label htmlFor="editLanguage">Idioma</Label>
                <Select
                  value={formData.language}
                  onValueChange={(value: any) => {
                    const newVoice = voicesByLanguage[value]?.voices[0] || 'echo';
                    setFormData({...formData, language: value, voiceId: newVoice});
                  }}
                >
                  <SelectTrigger data-testid="select-edit-language">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(voicesByLanguage).map(([code, data]) => (
                      <SelectItem key={code} value={code}>
                        {data.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="editVoiceId">Voz</Label>
                <div className="flex gap-2">
                  <Select
                    value={formData.voiceId}
                    onValueChange={(value) => setFormData({...formData, voiceId: value})}
                  >
                    <SelectTrigger data-testid="select-edit-voice">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {availableVoices.map((voice: string) => (
                        <SelectItem key={voice} value={voice}>
                          {voice}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleVoicePreview(formData.voiceId)}
                    disabled={isPlayingPreview}
                    data-testid="button-preview-voice-edit-form"
                  >
                    <Play className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div>
                <Label htmlFor="editPrompt">Prompt do Personagem *</Label>
                <Textarea
                  id="editPrompt"
                  value={formData.prompt}
                  onChange={(e) => setFormData({...formData, prompt: e.target.value})}
                  placeholder="Descreva a personalidade, objetivos e regras do seu personagem..."
                  rows={10}
                  required
                  data-testid="textarea-edit-prompt"
                />
              </div>

              <DialogFooter>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setShowEditDialog(false)}
                >
                  <X className="w-4 h-4 mr-2" />
                  Cancelar
                </Button>
                <Button 
                  type="submit"
                  disabled={updateCharacterMutation.isPending}
                  data-testid="button-edit-submit"
                >
                  {updateCharacterMutation.isPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Salvar Alterações
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Hidden file input for video uploads */}
        <input
          type="file"
          ref={videoInputRef}
          accept="video/*"
          style={{ display: 'none' }}
        />

        {/* Hidden audio element for voice previews */}
        <audio ref={audioRef} style={{ display: 'none' }} />
      </div>
    </div>
  );
}