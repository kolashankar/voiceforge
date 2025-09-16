import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  getCurrentLanguage, 
  changeLanguage, 
  getAvailableLanguages, 
  getLanguageInfo,
  type Language 
} from '@/lib/i18n';

interface LanguageContextType {
  currentLanguage: Language;
  availableLanguages: Language[];
  changeLanguage: (lang: Language) => Promise<boolean>;
  getLanguageInfo: (lang: Language) => { name: string; icon: string };
  isRTL: boolean;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

interface LanguageProviderProps {
  children: ReactNode;
}

export function LanguageProvider({ children }: LanguageProviderProps) {
  const { i18n } = useTranslation();
  const [currentLanguage, setCurrentLanguage] = useState<Language>(getCurrentLanguage());
  const [isRTL, setIsRTL] = useState(false);

  // RTL languages (as string array for broader language support)
  const rtlLanguages = ['ar', 'he', 'fa', 'ur'];

  useEffect(() => {
    const handleLanguageChange = (lng: string) => {
      // Normalize language code (e.g., 'en-US' -> 'en')
      const baseCode = lng.split('-')[0].toLowerCase();
      const lang = getCurrentLanguage(); // This already returns normalized code
      setCurrentLanguage(lang);
      setIsRTL(rtlLanguages.includes(lang));
      
      // Update document direction
      document.documentElement.dir = rtlLanguages.includes(lang) ? 'rtl' : 'ltr';
      
      // Update document language
      document.documentElement.lang = lang;
    };

    // Listen for language changes
    i18n.on('languageChanged', handleLanguageChange);

    // Set initial state
    handleLanguageChange(i18n.language);

    return () => {
      i18n.off('languageChanged', handleLanguageChange);
    };
  }, [i18n]);

  const handleChangeLanguage = async (lang: Language): Promise<boolean> => {
    try {
      const success = await changeLanguage(lang);
      if (success) {
        setCurrentLanguage(lang);
        
        // Dispatch custom event for components that need to react to language changes
        window.dispatchEvent(new CustomEvent('languageChanged', { 
          detail: { language: lang } 
        }));
      }
      return success;
    } catch (error) {
      console.error('Failed to change language:', error);
      return false;
    }
  };

  const value: LanguageContextType = {
    currentLanguage,
    availableLanguages: getAvailableLanguages(),
    changeLanguage: handleChangeLanguage,
    getLanguageInfo,
    isRTL,
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

// Hook for getting localized formatting functions
export function useLocalization() {
  const { currentLanguage } = useLanguage();
  
  const formatCurrency = (amount: number, currency = 'USD'): string => {
    try {
      return new Intl.NumberFormat(currentLanguage, {
        style: 'currency',
        currency,
      }).format(amount);
    } catch {
      return new Intl.NumberFormat('en', {
        style: 'currency',
        currency: 'USD',
      }).format(amount);
    }
  };

  const formatNumber = (num: number): string => {
    return new Intl.NumberFormat(currentLanguage).format(num);
  };

  const formatDate = (date: Date | string, options?: Intl.DateTimeFormatOptions): string => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    const defaultOptions: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    };
    
    return new Intl.DateTimeFormat(currentLanguage, { ...defaultOptions, ...options }).format(dateObj);
  };

  const formatRelativeTime = (date: Date | string): string => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - dateObj.getTime()) / 1000);
    
    if ('RelativeTimeFormat' in Intl) {
      const rtf = new Intl.RelativeTimeFormat(currentLanguage, { numeric: 'auto' });
      
      if (diffInSeconds < 60) {
        return rtf.format(-diffInSeconds, 'second');
      } else if (diffInSeconds < 3600) {
        return rtf.format(-Math.floor(diffInSeconds / 60), 'minute');
      } else if (diffInSeconds < 86400) {
        return rtf.format(-Math.floor(diffInSeconds / 3600), 'hour');
      } else {
        return rtf.format(-Math.floor(diffInSeconds / 86400), 'day');
      }
    }
    
    // Fallback using i18next
    const { t } = useTranslation();
    if (diffInSeconds < 60) {
      return t('time.justNow', { defaultValue: 'just now' });
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return t('time.minutesAgo', { count: minutes, defaultValue: `${minutes} minutes ago` });
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return t('time.hoursAgo', { count: hours, defaultValue: `${hours} hours ago` });
    } else {
      const days = Math.floor(diffInSeconds / 86400);
      return t('time.daysAgo', { count: days, defaultValue: `${days} days ago` });
    }
  };

  return {
    formatCurrency,
    formatNumber,
    formatDate,
    formatRelativeTime,
  };
}