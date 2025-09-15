import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Sidebar } from "@/components/layout/sidebar/navigation";
import { TopBar } from "@/components/layout/topbar/header";
import { useFirebaseAuth } from "@/hooks/auth/use-firebase-auth";
import { trackEvent } from "@/lib/analytics";
import type { Voice } from "@shared/schema";

export default function VoiceLibrarySelection() {
  const { user } = useFirebaseAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("all");
  const [selectedGender, setSelectedGender] = useState<string>("all");
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);

  const { data: voices, isLoading } = useQuery({
    queryKey: ['/api/voices'],
  });

  const filteredVoices = voices?.voices?.filter((voice: Voice) => {
    const matchesSearch = voice.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         voice.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesLanguage = selectedLanguage === "all" || voice.language === selectedLanguage;
    const matchesGender = selectedGender === "all" || voice.gender === selectedGender;
    
    return matchesSearch && matchesLanguage && matchesGender;
  }) || [];

  const languages = Array.from(new Set(voices?.voices?.map((v: Voice) => v.language) || []));
  const genders = ['male', 'female', 'neutral'];

  const playVoicePreview = async (voice: Voice) => {
    setPlayingVoice(voice.id);
    trackEvent('voice_preview', 'voice_library', voice.name);
    
    try {
      if (voice.previewUrl) {
        const audio = new Audio(voice.previewUrl);
        audio.onended = () => setPlayingVoice(null);
        audio.onerror = () => setPlayingVoice(null);
        await audio.play();
      } else {
        // Fallback: generate preview using TTS
        setTimeout(() => setPlayingVoice(null), 3000);
      }
    } catch (error) {
      console.error('Voice preview error:', error);
      setPlayingVoice(null);
    }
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

  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <Card className="w-full max-w-md mx-4">
          <CardHeader>
            <CardTitle className="text-center">Authentication Required</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-center text-muted-foreground mb-4">
              Please sign in to access the voice library
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background">
      <Sidebar />
      <main className="flex-1 flex flex-col overflow-hidden">
        <TopBar title="Voice Library" subtitle="Choose from our collection of professional AI voices" />
        
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Filters */}
            <Card data-testid="card-voice-filters">
              <CardHeader>
                <CardTitle>Filter Voices</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <Input
                      placeholder="Search voices..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      data-testid="input-search-voices"
                    />
                  </div>
                  
                  <div>
                    <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                      <SelectTrigger data-testid="select-language-filter">
                        <SelectValue placeholder="All Languages" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Languages</SelectItem>
                        {languages.map((lang) => (
                          <SelectItem key={lang} value={lang}>
                            {getLanguageDisplayName(lang)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Select value={selectedGender} onValueChange={setSelectedGender}>
                      <SelectTrigger data-testid="select-gender-filter">
                        <SelectValue placeholder="All Genders" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Genders</SelectItem>
                        {genders.map((gender) => (
                          <SelectItem key={gender} value={gender}>
                            <div className="flex items-center space-x-2">
                              <i className={`${getGenderIcon(gender)} ${getGenderColor(gender)}`}></i>
                              <span className="capitalize">{gender}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center">
                    <Button variant="outline" size="sm" data-testid="button-clear-filters">
                      <i className="fas fa-times mr-2"></i>
                      Clear Filters
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Voice Grid */}
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[...Array(9)].map((_, i) => (
                  <Card key={i} className="animate-pulse">
                    <CardHeader>
                      <div className="h-5 bg-muted rounded w-3/4"></div>
                      <div className="h-4 bg-muted rounded w-1/2"></div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        <div className="h-4 bg-muted rounded"></div>
                        <div className="h-4 bg-muted rounded w-2/3"></div>
                        <div className="h-10 bg-muted rounded"></div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : filteredVoices.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredVoices.map((voice: Voice) => (
                  <Card key={voice.id} className="hover:shadow-lg transition-shadow" data-testid={`card-voice-${voice.id}`}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-lg flex items-center space-x-2">
                            <span className="truncate" data-testid={`text-voice-name-${voice.id}`}>
                              {voice.name}
                            </span>
                            <i className={`${getGenderIcon(voice.gender)} ${getGenderColor(voice.gender)} text-sm`}></i>
                          </CardTitle>
                          <div className="flex items-center space-x-2 mt-1">
                            <Badge variant="outline" className="text-xs">
                              {getLanguageDisplayName(voice.language)}
                            </Badge>
                            {voice.accent && (
                              <Badge variant="secondary" className="text-xs">
                                {voice.accent}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    
                    <CardContent className="space-y-4">
                      {voice.description && (
                        <p className="text-sm text-muted-foreground line-clamp-3">
                          {voice.description}
                        </p>
                      )}

                      <div className="space-y-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => playVoicePreview(voice)}
                          disabled={playingVoice === voice.id}
                          data-testid={`button-preview-${voice.id}`}
                        >
                          {playingVoice === voice.id ? (
                            <>
                              <div className="animate-spin w-4 h-4 border-2 border-current border-t-transparent rounded-full mr-2" />
                              Playing...
                            </>
                          ) : (
                            <>
                              <i className="fas fa-play mr-2"></i>
                              Preview Voice
                            </>
                          )}
                        </Button>
                        
                        <Button
                          size="sm"
                          className="w-full"
                          data-testid={`button-select-${voice.id}`}
                        >
                          <i className="fas fa-check mr-2"></i>
                          Select Voice
                        </Button>
                      </div>

                      {/* Voice Characteristics */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="text-center p-2 bg-muted rounded">
                          <div className="font-medium text-foreground">Gender</div>
                          <div className="text-muted-foreground capitalize">{voice.gender}</div>
                        </div>
                        <div className="text-center p-2 bg-muted rounded">
                          <div className="font-medium text-foreground">Language</div>
                          <div className="text-muted-foreground">{voice.language.split('-')[0].toUpperCase()}</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="py-12">
                  <div className="text-center space-y-4">
                    <i className="fas fa-microphone text-4xl text-muted-foreground"></i>
                    <div>
                      <h3 className="text-lg font-semibold text-foreground">
                        {searchQuery || selectedLanguage !== "all" || selectedGender !== "all" 
                          ? 'No voices found'
                          : 'No voices available'
                        }
                      </h3>
                      <p className="text-muted-foreground">
                        {searchQuery || selectedLanguage !== "all" || selectedGender !== "all"
                          ? 'Try adjusting your search criteria or filters.'
                          : 'Voice library is currently being updated.'
                        }
                      </p>
                    </div>
                    {(searchQuery || selectedLanguage !== "all" || selectedGender !== "all") && (
                      <Button 
                        variant="outline"
                        onClick={() => {
                          setSearchQuery("");
                          setSelectedLanguage("all");
                          setSelectedGender("all");
                        }}
                        data-testid="button-clear-all-filters"
                      >
                        Clear All Filters
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
