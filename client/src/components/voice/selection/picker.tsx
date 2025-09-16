import { useState, useEffect, useCallback, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { trackEvent } from "@/lib/analytics";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { Voice } from "@shared/schema";

interface VoicePickerProps {
  selectedVoiceId?: string;
  language?: string;
  emotion?: string;
  onVoiceSelect: (voice: Voice) => void;
  onClose?: () => void;
}

export function VoicePicker({ 
  selectedVoiceId, 
  language, 
  emotion,
  onVoiceSelect, 
  onClose 
}: VoicePickerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGender, setSelectedGender] = useState<string>("all");
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  const [focusedVoiceIndex, setFocusedVoiceIndex] = useState(0);
  const [announcementText, setAnnouncementText] = useState("");
  
  const { toast } = useToast();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const voiceListRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const { data: voices, isLoading } = useQuery({
    queryKey: ['/api/voices', language],
  });

  // Filter voices based on emotion compatibility
  const getEmotionCompatibleVoices = (voiceList: Voice[]) => {
    if (!emotion || emotion === 'neutral') return voiceList;
    
    // Prioritize voices that work well with specific emotions
    const emotionPreferences: Record<string, string[]> = {
      excited: ['energetic', 'cheerful', 'enthusiastic'],
      happy: ['cheerful', 'bright', 'warm'],
      sad: ['calm', 'gentle', 'soft'],
      angry: ['confident', 'strong', 'authoritative'],
      neutral: ['professional', 'clear', 'standard'],
    };

    const preferences = emotionPreferences[emotion] || [];
    
    return voiceList.sort((a, b) => {
      const aScore = preferences.some(pref => 
        a.description?.toLowerCase().includes(pref) || 
        a.name.toLowerCase().includes(pref)
      ) ? 1 : 0;
      
      const bScore = preferences.some(pref => 
        b.description?.toLowerCase().includes(pref) || 
        b.name.toLowerCase().includes(pref)
      ) ? 1 : 0;
      
      return bScore - aScore;
    });
  };

  const filteredVoices = getEmotionCompatibleVoices(
    voices?.voices?.filter((voice: Voice) => {
      const matchesSearch = voice.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           voice.description?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesGender = selectedGender === "all" || voice.gender === selectedGender;
      const matchesLanguage = !language || voice.language === language;
      
      return matchesSearch && matchesGender && matchesLanguage;
    }) || []
  );

  // Keyboard navigation handler
  const handleKeyDown = useCallback((event: React.KeyboardEvent) => {
    if (filteredVoices.length === 0) return;

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setFocusedVoiceIndex((prev) => {
          const newIndex = Math.min(prev + 1, filteredVoices.length - 1);
          announceVoice(filteredVoices[newIndex]);
          return newIndex;
        });
        break;
      case 'ArrowUp':
        event.preventDefault();
        setFocusedVoiceIndex((prev) => {
          const newIndex = Math.max(prev - 1, 0);
          announceVoice(filteredVoices[newIndex]);
          return newIndex;
        });
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (filteredVoices[focusedVoiceIndex]) {
          handleVoiceSelect(filteredVoices[focusedVoiceIndex]);
        }
        break;
      case 'p':
      case 'P':
        event.preventDefault();
        if (filteredVoices[focusedVoiceIndex]) {
          playVoicePreview(filteredVoices[focusedVoiceIndex]);
        }
        break;
      case 'Escape':
        onClose?.();
        break;
    }
  }, [filteredVoices, focusedVoiceIndex]);

  // Voice announcement for screen readers
  const announceVoice = useCallback((voice: Voice) => {
    const recommendation = getEmotionRecommendation(voice);
    const announcement = `${voice.name}, ${voice.gender}, ${getLanguageDisplayName(voice.language)}. ${voice.description || ''}. ${recommendation ? 'Recommended for ' + emotion : ''}`;
    setAnnouncementText(announcement);
  }, [emotion]);

  // Update focused index when filtered voices change
  useEffect(() => {
    if (filteredVoices.length > 0 && focusedVoiceIndex >= filteredVoices.length) {
      setFocusedVoiceIndex(0);
    }
  }, [filteredVoices.length, focusedVoiceIndex]);

  // Focus search input on mount
  useEffect(() => {
    searchInputRef.current?.focus();
  }, []);

  const playVoicePreview = async (voice: Voice) => {
    setPlayingVoice(voice.id);
    trackEvent('voice_preview', 'voice_picker', voice.name);
    
    // Announce to screen readers
    toast({ 
      title: `Playing preview for ${voice.name}`, 
      description: `${voice.gender} voice in ${getLanguageDisplayName(voice.language)}`,
      duration: 2000 
    });
    
    try {
      if (voice.previewUrl) {
        const audio = new Audio(voice.previewUrl);
        audio.onended = () => {
          setPlayingVoice(null);
          toast({ title: "Preview finished", duration: 1000 });
        };
        audio.onerror = () => {
          setPlayingVoice(null);
          toast({ 
            title: "Preview unavailable", 
            variant: "destructive",
            duration: 2000 
          });
        };
        await audio.play();
      } else {
        // Simulate preview playback
        setTimeout(() => {
          setPlayingVoice(null);
          toast({ title: "Preview finished", duration: 1000 });
        }, 3000);
      }
    } catch (error) {
      console.error('Voice preview error:', error);
      setPlayingVoice(null);
      toast({ 
        title: "Could not play preview", 
        variant: "destructive",
        duration: 2000 
      });
    }
  };

  const handleVoiceSelect = (voice: Voice) => {
    onVoiceSelect(voice);
    trackEvent('voice_selected', 'voice_picker', voice.name);
    toast({ 
      title: `Selected ${voice.name}`, 
      description: `${voice.gender} voice in ${getLanguageDisplayName(voice.language)}`,
      duration: 2000 
    });
    onClose?.();
  };

  const getLanguageDisplayName = (code: string) => {
    const languageNames: Record<string, string> = {
      'en-US': 'English (US)',
      'en-GB': 'English (UK)',
      'es-ES': 'Spanish',
      'fr-FR': 'French',
      'de-DE': 'German',
      'it-IT': 'Italian',
      'pt-BR': 'Portuguese',
      'hi-IN': 'Hindi',
      'te-IN': 'Telugu',
      'ta-IN': 'Tamil',
      'bn-IN': 'Bengali',
    };
    return languageNames[code] || code;
  };

  const getGenderIcon = (gender: string) => {
    switch (gender.toLowerCase()) {
      case 'male': return 'fas fa-mars';
      case 'female': return 'fas fa-venus';
      default: return 'fas fa-genderless';
    }
  };

  const getGenderColor = (gender: string) => {
    switch (gender.toLowerCase()) {
      case 'male': return 'text-blue-400';
      case 'female': return 'text-pink-400';
      default: return 'text-gray-400';
    }
  };

  const getEmotionRecommendation = (voice: Voice) => {
    if (!emotion || emotion === 'neutral') return null;
    
    const emotionTags: Record<string, string[]> = {
      excited: ['energetic', 'enthusiastic', 'dynamic'],
      happy: ['cheerful', 'bright', 'warm', 'friendly'],
      sad: ['calm', 'gentle', 'soft', 'soothing'],
      angry: ['confident', 'strong', 'authoritative', 'powerful'],
    };

    const tags = emotionTags[emotion] || [];
    const matches = tags.filter(tag => 
      voice.description?.toLowerCase().includes(tag) || 
      voice.name.toLowerCase().includes(tag)
    );

    if (matches.length > 0) {
      return 'recommended';
    }

    return null;
  };

  return (
    <Card 
      ref={cardRef}
      className="w-full max-w-4xl mx-auto" 
      data-testid="voice-picker"
      role="dialog"
      aria-labelledby="voice-picker-title"
      aria-describedby="voice-picker-description"
      onKeyDown={handleKeyDown}
      tabIndex={-1}
    >
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle id="voice-picker-title" className="flex items-center space-x-2">
            <i className="fas fa-microphone text-primary" aria-hidden="true"></i>
            <span>Choose Voice</span>
            {emotion && (
              <Badge variant="outline" className="ml-2">
                For {emotion} emotion
              </Badge>
            )}
          </CardTitle>
          {onClose && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={onClose} 
              data-testid="button-close-picker"
              aria-label="Close voice picker (Escape)"
            >
              <i className="fas fa-times" aria-hidden="true"></i>
            </Button>
          )}
        </div>
        <p id="voice-picker-description" className="text-sm text-muted-foreground">
          Use arrow keys to navigate, Enter to select, P to preview, or Escape to close.
          {filteredVoices.length > 0 && ` Found ${filteredVoices.length} voice${filteredVoices.length !== 1 ? 's' : ''}.`}
        </p>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Input
            ref={searchInputRef}
            placeholder="Search voices..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="input-search-voices"
            aria-label="Search voices by name or description"
            aria-describedby="search-help"
          />
          <div id="search-help" className="sr-only">
            Search results will update automatically as you type
          </div>
          
          <Select value={selectedGender} onValueChange={setSelectedGender}>
            <SelectTrigger 
              data-testid="select-gender-filter"
              aria-label="Filter by gender"
            >
              <SelectValue placeholder="All Genders" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Genders</SelectItem>
              <SelectItem value="male">
                <div className="flex items-center space-x-2">
                  <i className="fas fa-mars text-blue-400" aria-hidden="true"></i>
                  <span>Male</span>
                </div>
              </SelectItem>
              <SelectItem value="female">
                <div className="flex items-center space-x-2">
                  <i className="fas fa-venus text-pink-400" aria-hidden="true"></i>
                  <span>Female</span>
                </div>
              </SelectItem>
              <SelectItem value="neutral">
                <div className="flex items-center space-x-2">
                  <i className="fas fa-genderless text-gray-400" aria-hidden="true"></i>
                  <span>Neutral</span>
                </div>
              </SelectItem>
            </SelectContent>
          </Select>

          <div 
            className="flex items-center text-sm text-muted-foreground"
            role="status"
            aria-live="polite"
          >
            {filteredVoices.length} voice{filteredVoices.length !== 1 ? 's' : ''} available
          </div>
        </div>

        {/* Live announcement for screen readers */}
        <div 
          className="sr-only" 
          aria-live="polite" 
          aria-atomic="true"
        >
          {announcementText}
        </div>

        {/* Voice List */}
        <ScrollArea className="h-96">
          {isLoading ? (
            <div 
              className="space-y-3"
              role="status"
              aria-label="Loading voices"
              aria-live="polite"
            >
              {[...Array(6)].map((_, i) => (
                <div key={i} className="flex items-center space-x-4 p-3 border rounded-lg animate-pulse" aria-hidden="true">
                  <div className="w-12 h-12 bg-muted rounded-full"></div>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-muted rounded w-1/3"></div>
                    <div className="h-3 bg-muted rounded w-1/2"></div>
                  </div>
                  <div className="w-20 h-8 bg-muted rounded"></div>
                </div>
              ))}
            </div>
          ) : filteredVoices.length > 0 ? (
            <div 
              ref={voiceListRef}
              className="space-y-3"
              role="listbox"
              aria-label="Available voices"
              aria-activedescendant={filteredVoices[focusedVoiceIndex]?.id}
            >
              {filteredVoices.map((voice: Voice, index) => {
                const isSelected = voice.id === selectedVoiceId;
                const isPlaying = playingVoice === voice.id;
                const recommendation = getEmotionRecommendation(voice);
                const isFocused = focusedVoiceIndex === index;
                
                return (
                  <div
                    key={voice.id}
                    id={voice.id}
                    className={cn(
                      "flex items-center space-x-4 p-3 border rounded-lg cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-ring",
                      isSelected 
                        ? 'border-primary bg-primary/5' 
                        : 'border-border hover:border-primary/50 hover:bg-muted/50',
                      isFocused && "ring-2 ring-primary bg-accent/10"
                    )}
                    onClick={() => handleVoiceSelect(voice)}
                    data-testid={`voice-option-${voice.id}`}
                    role="option"
                    aria-selected={isSelected}
                    tabIndex={isFocused ? 0 : -1}
                    onFocus={() => setFocusedVoiceIndex(index)}
                    aria-describedby={`voice-${voice.id}-description`}
                  >
                    {/* Voice Avatar */}
                    <div 
                      className={`w-12 h-12 rounded-full flex items-center justify-center ${
                        voice.gender === 'male' ? 'bg-blue-100 text-blue-600' :
                        voice.gender === 'female' ? 'bg-pink-100 text-pink-600' :
                        'bg-gray-100 text-gray-600'
                      }`}
                      aria-hidden="true"
                    >
                      <i className={`${getGenderIcon(voice.gender)} text-lg`}></i>
                    </div>

                    {/* Voice Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <h4 className="font-medium text-foreground truncate" data-testid={`text-voice-name-${voice.id}`}>
                          {voice.name}
                        </h4>
                        {recommendation && (
                          <Badge variant="default" className="text-xs">
                            Recommended
                          </Badge>
                        )}
                        {isSelected && (
                          <Badge variant="outline" className="text-xs">
                            Selected
                          </Badge>
                        )}
                      </div>
                      
                      <div className="flex items-center space-x-3 mt-1">
                        <span className="text-sm text-muted-foreground">
                          {getLanguageDisplayName(voice.language)}
                        </span>
                        {voice.accent && (
                          <Badge variant="secondary" className="text-xs">
                            {voice.accent}
                          </Badge>
                        )}
                      </div>
                      
                      {voice.description && (
                        <p 
                          id={`voice-${voice.id}-description`}
                          className="text-xs text-muted-foreground mt-1 line-clamp-1"
                        >
                          {voice.description}
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          playVoicePreview(voice);
                        }}
                        disabled={isPlaying}
                        data-testid={`button-preview-${voice.id}`}
                        aria-label={`Preview ${voice.name} voice sample (Press P when focused)`}
                        aria-describedby={`preview-status-${voice.id}`}
                      >
                        {isPlaying ? (
                          <>
                            <div className="animate-spin w-3 h-3 border-2 border-current border-t-transparent rounded-full mr-1" aria-hidden="true" />
                            Playing
                          </>
                        ) : (
                          <>
                            <i className="fas fa-play mr-1" aria-hidden="true"></i>
                            Preview
                          </>
                        )}
                      </Button>
                      <div id={`preview-status-${voice.id}`} className="sr-only">
                        {isPlaying ? "Currently playing preview" : "Preview available"}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div 
              className="text-center py-8"
              role="status"
              aria-live="polite"
            >
              <i className="fas fa-search text-2xl text-muted-foreground mb-2" aria-hidden="true"></i>
              <p className="text-muted-foreground">No voices found matching your criteria</p>
              <p className="text-sm text-muted-foreground mt-1">Try adjusting your search or filters</p>
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}