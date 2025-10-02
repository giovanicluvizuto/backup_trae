import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import type { TranslationDict, Settings } from '@shared/schema-sqlite';

interface I18nContextType {
  currentLanguage: string;
  translations: TranslationDict;
  isLoading: boolean;
  error: string | null;
  setLanguage: (language: string) => void;
  t: (key: string, params?: Record<string, string>) => string;
}

const I18nContext = createContext<I18nContextType | null>(null);

interface I18nProviderProps {
  children: ReactNode;
  defaultLanguage?: string;
}

export function I18nProvider({ children, defaultLanguage = 'pt-BR' }: I18nProviderProps) {
  const [currentLanguage, setCurrentLanguage] = useState<string>(defaultLanguage);

  // Fetch settings to detect active character language
  // Usando configurações padrão do queryClient para evitar conflitos
  const { data: settings } = useQuery<Settings>({
    queryKey: ['/api/settings/public'],
    // Configurações padrão do queryClient serão aplicadas automaticamente
  });

  // Get the active character and update language when it changes
  useEffect(() => {
    if (settings?.characters) {
      const activeCharacter = settings.characters.find(c => c.id === settings.currentCharacterId) || 
                            settings.characters.find(c => c.isActive) || 
                            settings.characters[0];
      
      if (activeCharacter?.language && activeCharacter.language !== currentLanguage) {
        console.log(`🌐 Changing language from ${currentLanguage} to ${activeCharacter.language} for character: ${activeCharacter.characterName}`);
        setCurrentLanguage(activeCharacter.language);
      }
    }
  }, [settings?.currentCharacterId, settings?.characters, currentLanguage]);

  // Fetch translations for current language
  const { 
    data: translationsData, 
    isLoading, 
    error,
    refetch 
  } = useQuery({
    queryKey: ['/api/i18n', currentLanguage],
    queryFn: async () => {
      const { apiRequest } = await import('@/lib/queryClient');
      
      // Debug logs para ngrok
      if (window.location.hostname.includes('ngrok')) {
        console.log(`🌐 [NGROK DEBUG] Loading translations:`, {
          language: currentLanguage,
          hostname: window.location.hostname,
          origin: window.location.origin
        });
      }
      
      try {
        const result = await apiRequest(`/api/i18n?lang=${currentLanguage}`, {
          headers: { 
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache'
          }
        });
        
        // Debug de sucesso para ngrok
        if (window.location.hostname.includes('ngrok')) {
          console.log(`✅ [NGROK DEBUG] Translations loaded:`, {
            language: currentLanguage,
            translationsCount: Object.keys(result.translations || {}).length,
            fallback: result.fallback
          });
        }
        
        return result;
      } catch (error: any) {
        // Debug de erro para ngrok
        if (window.location.hostname.includes('ngrok')) {
          console.error(`🚨 [NGROK DEBUG] Translation error:`, {
            language: currentLanguage,
            error: error.message,
            stack: error.stack
          });
        }
        
        // Handle 304 Not Modified - return cached data instead of throwing
        if (error.message?.includes('304')) {
          const cachedData = queryClient.getQueryData(['/api/i18n', currentLanguage]);
          if (cachedData) {
            console.log(`🔄 [NGROK DEBUG] Using cached translations for ${currentLanguage}`);
            return cachedData;
          }
        }
        
        if (error.message?.includes('404') || error.message?.includes('500')) {
          throw new Error('Failed to fetch translations');
        }
        throw error;
      }
    },
    retry: 1,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const translations = translationsData?.translations || {};
  const fallbackLanguage = translationsData?.fallback || 'pt-BR';

  // Translation function with parameter interpolation
  const t = (key: string, params?: Record<string, string>): string => {
    // Normalize key: convert snake_case to kebab-case for lookup
    const normalizedKey = key.replace(/_/g, '-');
    let text = translations[normalizedKey] || translations[key];
    
    // Fallback to Portuguese if key not found in current language
    if (!text && currentLanguage !== fallbackLanguage) {
      // Try to get from fallback language query cache
      const fallbackQuery = queryClient.getQueryData(['/api/i18n', fallbackLanguage]);
      if (fallbackQuery && typeof fallbackQuery === 'object' && 'translations' in fallbackQuery) {
        const fallbackTranslations = (fallbackQuery as any).translations;
        text = fallbackTranslations[normalizedKey] || fallbackTranslations[key];
      }
      
      // If still not found, try from the fallback in current response
      if (!text && translationsData?.fallback === fallbackLanguage) {
        // This means we need the server to provide fallback translations in the response
        console.warn(`Translation key "${key}" not found in ${currentLanguage} or fallback ${fallbackLanguage}`);
      }
    }
    
    // Ultimate fallback to key itself (better than showing undefined)
    if (!text) {
      console.warn(`Translation key not found: ${key}`);
      // Return key in a user-friendly format (remove underscores, capitalize)
      return key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    }

    // Replace parameters in text like {name}, {count}, etc.
    if (params) {
      Object.entries(params).forEach(([param, value]) => {
        text = text.replace(new RegExp(`\\{${param}\\}`, 'g'), value);
      });
    }

    return text;
  };

  // Function to change language
  const setLanguage = (newLanguage: string) => {
    if (newLanguage !== currentLanguage) {
      setCurrentLanguage(newLanguage);
      // Invalidate and refetch translations
      queryClient.invalidateQueries({ queryKey: ['/api/i18n', newLanguage] });
    }
  };

  // Get default language from settings on mount
  useEffect(() => {
    const fetchDefaultLanguage = async () => {
      try {
        const { apiRequest } = await import('@/lib/queryClient');
        const data = await apiRequest('/api/settings/public');
        if (data.ui?.defaultLanguage && data.ui.defaultLanguage !== currentLanguage) {
          setCurrentLanguage(data.ui.defaultLanguage);
        }
      } catch (error) {
        console.warn('Could not fetch default language from settings:', error);
      }
    };

    fetchDefaultLanguage();
  }, []);

  const contextValue: I18nContextType = {
    currentLanguage,
    translations,
    isLoading,
    error: error?.message || null,
    setLanguage,
    t
  };

  return (
    <I18nContext.Provider value={contextValue}>
      {children}
    </I18nContext.Provider>
  );
}

// Hook to use translations
export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
}

// Utility function for components outside provider (emergency fallback)
export function t(key: string, params?: Record<string, string>): string {
  console.warn('Using fallback t() function - component should be wrapped in I18nProvider');
  return params ? key.replace(/\{(\w+)\}/g, (match, param) => params[param] || match) : key;
}