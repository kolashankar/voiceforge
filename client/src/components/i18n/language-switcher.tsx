import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Globe, Languages } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useLanguage } from './language-provider';
import { cn } from '@/lib/utils';

interface LanguageSwitcherProps {
  variant?: 'button' | 'compact' | 'inline';
  showIcon?: boolean;
  showLabel?: boolean;
  className?: string;
}

export function LanguageSwitcher({ 
  variant = 'button', 
  showIcon = true, 
  showLabel = true,
  className 
}: LanguageSwitcherProps) {
  const { t } = useTranslation();
  const { currentLanguage, availableLanguages, changeLanguage, getLanguageInfo } = useLanguage();
  const [isChanging, setIsChanging] = useState(false);

  const handleLanguageChange = async (lang: string) => {
    if (lang === currentLanguage || isChanging) return;
    
    setIsChanging(true);
    try {
      const success = await changeLanguage(lang as any);
      if (!success) {
        console.error('Failed to change language');
      }
    } catch (error) {
      console.error('Error changing language:', error);
    } finally {
      setIsChanging(false);
    }
  };

  const currentLangInfo = getLanguageInfo(currentLanguage);

  // Compact variant - just icon and chevron
  if (variant === 'compact') {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className={cn('h-8 w-8 p-0', className)}
            disabled={isChanging}
            data-testid="button-language-switcher-compact"
            aria-label={t('common.language')}
          >
            <Globe className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel>{t('common.language')}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {availableLanguages.map((lang) => {
            const langInfo = getLanguageInfo(lang);
            return (
              <DropdownMenuItem
                key={lang}
                onClick={() => handleLanguageChange(lang)}
                className="flex items-center justify-between cursor-pointer"
                data-testid={`option-language-${lang}`}
              >
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  <span>{langInfo.name}</span>
                </div>
                {currentLanguage === lang && (
                  <Check className="h-4 w-4" />
                )}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  // Inline variant - for settings pages
  if (variant === 'inline') {
    return (
      <div className={cn('space-y-2', className)}>
        <label className="text-sm font-medium" htmlFor="language-select">
          {t('common.language')}
        </label>
        <select
          id="language-select"
          value={currentLanguage}
          onChange={(e) => handleLanguageChange(e.target.value)}
          disabled={isChanging}
          className="w-full p-2 border border-input rounded-md bg-background text-foreground"
          data-testid="select-language-inline"
        >
          {availableLanguages.map((lang) => {
            const langInfo = getLanguageInfo(lang);
            return (
              <option key={lang} value={lang}>
                {langInfo.name}
              </option>
            );
          })}
        </select>
      </div>
    );
  }

  // Default button variant
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn('flex items-center gap-2', className)}
          disabled={isChanging}
          data-testid="button-language-switcher"
        >
          {showIcon && <Languages className="h-4 w-4" />}
          {showLabel && (
            <span className="hidden sm:inline">{currentLangInfo.name}</span>
          )}
          <ChevronDown className="h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel className="flex items-center gap-2">
          <Globe className="h-4 w-4" />
          {t('settings.language.interfaceLanguage')}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {availableLanguages.map((lang) => {
          const langInfo = getLanguageInfo(lang);
          return (
            <DropdownMenuItem
              key={lang}
              onClick={() => handleLanguageChange(lang)}
              className="flex items-center justify-between cursor-pointer"
              data-testid={`option-language-${lang}`}
            >
              <div className="flex items-center gap-3">
                <Globe className="h-4 w-4 w-6" />
                <span>{langInfo.name}</span>
              </div>
              {currentLanguage === lang && (
                <Check className="h-4 w-4 text-primary" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// Floating language switcher for accessibility
export function FloatingLanguageSwitcher() {
  const { t } = useTranslation();
  
  return (
    <div className="fixed bottom-4 right-4 z-50">
      <LanguageSwitcher 
        variant="compact" 
        className="shadow-lg border-2 bg-background/95 backdrop-blur-sm hover:bg-background"
      />
    </div>
  );
}

// Language switcher for mobile
export function MobileLanguageSwitcher() {
  const { t } = useTranslation();
  const { currentLanguage, availableLanguages, changeLanguage, getLanguageInfo } = useLanguage();
  const [isChanging, setIsChanging] = useState(false);

  const handleLanguageChange = async (lang: string) => {
    if (lang === currentLanguage || isChanging) return;
    
    setIsChanging(true);
    try {
      const success = await changeLanguage(lang as any);
      if (!success) {
        console.error('Failed to change language');
      }
    } catch (error) {
      console.error('Error changing language:', error);
    } finally {
      setIsChanging(false);
    }
  };

  return (
    <div className="p-4 border-t">
      <h3 className="font-medium mb-3 flex items-center gap-2">
        <Globe className="h-4 w-4" />
        {t('common.language')}
      </h3>
      <div className="grid grid-cols-2 gap-2">
        {availableLanguages.map((lang) => {
          const langInfo = getLanguageInfo(lang);
          const isSelected = currentLanguage === lang;
          return (
            <Button
              key={lang}
              variant={isSelected ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleLanguageChange(lang)}
              disabled={isChanging}
              className="flex items-center gap-2 justify-start"
              data-testid={`button-mobile-language-${lang}`}
            >
              <Globe className="h-4 w-4" />
              <span className="truncate">{langInfo.name}</span>
              {isSelected && <Check className="h-3 w-3 ml-auto" />}
            </Button>
          );
        })}
      </div>
    </div>
  );
}