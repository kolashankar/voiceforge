import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlayIcon, PauseIcon, VolumeIcon, MicIcon } from "lucide-react";

interface Voice {
  id: string;
  name: string;
  gender: 'male' | 'female' | 'neutral';
  language: string;
  accent?: string;
  emotionCapabilities: string[];
  prosodyFeatures: {
    naturalness: number;
    expressiveness: number;
    clarity: number;
    warmth: number;
  };
  previewUrl?: string;
}

interface VoiceSelectionProps {
  selectedVoiceId?: string;
  targetEmotion?: string;
  text?: string;
  language?: string;
  onVoiceSelect: (voiceId: string) => void;
  onPreviewPlay?: (voiceId: string) => void;
}

export function AdvancedVoicePicker({
  selectedVoiceId,
  targetEmotion = 'neutral',
  text = '',
  language = 'en-US',
  onVoiceSelect,
  onPreviewPlay
}: VoiceSelectionProps) {
  const [filters, setFilters] = useState({
    gender: 'any',
    emotion: targetEmotion,
    language: language,
    minNaturalness: 0.7,
    minExpressiveness: 0.5
  });
  
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  const [voiceSettings, setVoiceSettings] = useState({
    pitch: 0,
    speed: 1.0,
    emotionIntensity: 0.7
  });

  const { data: voices = [], isLoading } = useQuery({
    queryKey: ['/api/voices', filters.language],
    enabled: true
  });

  const { data: voiceCompatibility } = useQuery({
    queryKey: ['/api/voices/compatibility', text, targetEmotion],
    enabled: !!text && !!targetEmotion
  });

  const filteredVoices = voices.filter((voice: Voice) => {
    if (filters.gender !== 'any' && voice.gender !== filters.gender) return false;
    if (!voice.emotionCapabilities.includes(filters.emotion)) return false;
    if (voice.prosodyFeatures.naturalness < filters.minNaturalness) return false;
    if (voice.prosodyFeatures.expressiveness < filters.minExpressiveness) return false;
    return true;
  });

  const sortedVoices = filteredVoices.sort((a: Voice, b: Voice) => {
    // Prioritize voices with compatibility scores if available
    const aScore = voiceCompatibility?.compatibilityScores?.[a.id] || 0;
    const bScore = voiceCompatibility?.compatibilityScores?.[b.id] || 0;
    if (aScore !== bScore) return bScore - aScore;
    
    // Secondary sort by prosody features
    return (b.prosodyFeatures.naturalness + b.prosodyFeatures.expressiveness) - 
           (a.prosodyFeatures.naturalness + a.prosodyFeatures.expressiveness);
  });

  const handleVoicePreview = async (voice: Voice) => {
    if (playingVoice === voice.id) {
      setPlayingVoice(null);
      return;
    }

    setPlayingVoice(voice.id);
    
    try {
      const response = await fetch('/api/voices/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceId: voice.id,
          text: text || `Hello, this is ${voice.name} speaking in ${targetEmotion} emotion.`,
          emotion: targetEmotion,
          settings: voiceSettings
        })
      });
      
      const { audioUrl } = await response.json();
      
      const audio = new Audio(audioUrl);
      audio.onended = () => setPlayingVoice(null);
      audio.play();
      
      onPreviewPlay?.(voice.id);
    } catch (error) {
      console.error('Preview failed:', error);
      setPlayingVoice(null);
    }
  };

  const getEmotionColor = (emotion: string): string => {
    const colors: Record<string, string> = {
      happy: 'bg-yellow-100 text-yellow-800',
      sad: 'bg-blue-100 text-blue-800',
      excited: 'bg-orange-100 text-orange-800',
      angry: 'bg-red-100 text-red-800',
      neutral: 'bg-gray-100 text-gray-800',
      calm: 'bg-green-100 text-green-800',
      surprised: 'bg-purple-100 text-purple-800',
      fearful: 'bg-indigo-100 text-indigo-800'
    };
    return colors[emotion] || colors.neutral;
  };

  return (
    <div className="space-y-6" data-testid="advanced-voice-picker">
      {/* Voice Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MicIcon className="w-5 h-5" />
            Voice Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Gender</label>
              <Select 
                value={filters.gender} 
                onValueChange={(value) => setFilters(prev => ({ ...prev, gender: value }))}
                data-testid="select-gender"
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any Gender</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="neutral">Neutral</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">Target Emotion</label>
              <Select 
                value={filters.emotion} 
                onValueChange={(value) => setFilters(prev => ({ ...prev, emotion: value }))}
                data-testid="select-emotion"
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="neutral">Neutral</SelectItem>
                  <SelectItem value="happy">Happy</SelectItem>
                  <SelectItem value="sad">Sad</SelectItem>
                  <SelectItem value="excited">Excited</SelectItem>
                  <SelectItem value="angry">Angry</SelectItem>
                  <SelectItem value="calm">Calm</SelectItem>
                  <SelectItem value="surprised">Surprised</SelectItem>
                  <SelectItem value="fearful">Fearful</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">Language</label>
              <Select 
                value={filters.language} 
                onValueChange={(value) => setFilters(prev => ({ ...prev, language: value }))}
                data-testid="select-language"
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en-US">English (US)</SelectItem>
                  <SelectItem value="en-GB">English (UK)</SelectItem>
                  <SelectItem value="es-ES">Spanish</SelectItem>
                  <SelectItem value="fr-FR">French</SelectItem>
                  <SelectItem value="de-DE">German</SelectItem>
                  <SelectItem value="it-IT">Italian</SelectItem>
                  <SelectItem value="pt-BR">Portuguese</SelectItem>
                  <SelectItem value="ja-JP">Japanese</SelectItem>
                  <SelectItem value="ko-KR">Korean</SelectItem>
                  <SelectItem value="zh-CN">Chinese</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">
                Minimum Naturalness: {filters.minNaturalness.toFixed(1)}
              </label>
              <Slider
                value={[filters.minNaturalness]}
                onValueChange={([value]) => setFilters(prev => ({ ...prev, minNaturalness: value }))}
                min={0}
                max={1}
                step={0.1}
                className="w-full"
                data-testid="slider-naturalness"
              />
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">
                Minimum Expressiveness: {filters.minExpressiveness.toFixed(1)}
              </label>
              <Slider
                value={[filters.minExpressiveness]}
                onValueChange={([value]) => setFilters(prev => ({ ...prev, minExpressiveness: value }))}
                min={0}
                max={1}
                step={0.1}
                className="w-full"
                data-testid="slider-expressiveness"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Voice Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Voice Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">
                Pitch: {voiceSettings.pitch > 0 ? '+' : ''}{voiceSettings.pitch}
              </label>
              <Slider
                value={[voiceSettings.pitch]}
                onValueChange={([value]) => setVoiceSettings(prev => ({ ...prev, pitch: value }))}
                min={-20}
                max={20}
                step={0.5}
                className="w-full"
                data-testid="slider-pitch"
              />
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">
                Speed: {voiceSettings.speed.toFixed(1)}x
              </label>
              <Slider
                value={[voiceSettings.speed]}
                onValueChange={([value]) => setVoiceSettings(prev => ({ ...prev, speed: value }))}
                min={0.25}
                max={4.0}
                step={0.05}
                className="w-full"
                data-testid="slider-speed"
              />
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">
                Emotion Intensity: {(voiceSettings.emotionIntensity * 100).toFixed(0)}%
              </label>
              <Slider
                value={[voiceSettings.emotionIntensity]}
                onValueChange={([value]) => setVoiceSettings(prev => ({ ...prev, emotionIntensity: value }))}
                min={0}
                max={1}
                step={0.05}
                className="w-full"
                data-testid="slider-emotion-intensity"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Voice Selection Grid */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Available Voices ({sortedVoices.length})</h3>
          {voiceCompatibility?.recommendedVoices && (
            <Badge variant="secondary" data-testid="compatibility-indicator">
              AI-Recommended for "{targetEmotion}"
            </Badge>
          )}
        </div>
        
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-4">
                  <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2 mb-4"></div>
                  <div className="h-8 bg-gray-200 rounded"></div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedVoices.map((voice: Voice) => {
              const isSelected = selectedVoiceId === voice.id;
              const isPlaying = playingVoice === voice.id;
              const compatibilityScore = voiceCompatibility?.compatibilityScores?.[voice.id];
              const isRecommended = voiceCompatibility?.recommendedVoices?.some((rv: Voice) => rv.id === voice.id);
              
              return (
                <Card 
                  key={voice.id} 
                  className={`cursor-pointer transition-all hover-elevate ${
                    isSelected ? 'ring-2 ring-primary' : ''
                  } ${isRecommended ? 'border-primary' : ''}`}
                  onClick={() => onVoiceSelect(voice.id)}
                  data-testid={`voice-card-${voice.id}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h4 className="font-semibold flex items-center gap-2">
                          {voice.name}
                          {isRecommended && (
                            <Badge variant="default" className="text-xs">
                              Recommended
                            </Badge>
                          )}
                        </h4>
                        <p className="text-sm text-muted-foreground">
                          {voice.gender} • {voice.language}
                          {voice.accent && ` • ${voice.accent}`}
                        </p>
                      </div>
                      
                      {compatibilityScore && (
                        <div className="text-xs">
                          <div className="text-center">
                            <div className="font-semibold">{(compatibilityScore * 100).toFixed(0)}%</div>
                            <div className="text-muted-foreground">match</div>
                          </div>
                        </div>
                      )}
                    </div>
                    
                    {/* Emotion Capabilities */}
                    <div className="flex flex-wrap gap-1 mb-3">
                      {voice.emotionCapabilities.map((emotion) => (
                        <Badge 
                          key={emotion} 
                          variant="outline" 
                          className={`text-xs ${emotion === filters.emotion ? getEmotionColor(emotion) : ''}`}
                        >
                          {emotion}
                        </Badge>
                      ))}
                    </div>
                    
                    {/* Prosody Features */}
                    <div className="space-y-1 mb-3">
                      <div className="flex justify-between text-xs">
                        <span>Naturalness</span>
                        <span>{(voice.prosodyFeatures.naturalness * 100).toFixed(0)}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-1">
                        <div 
                          className="bg-primary h-1 rounded-full" 
                          style={{ width: `${voice.prosodyFeatures.naturalness * 100}%` }}
                        ></div>
                      </div>
                      
                      <div className="flex justify-between text-xs">
                        <span>Expressiveness</span>
                        <span>{(voice.prosodyFeatures.expressiveness * 100).toFixed(0)}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-1">
                        <div 
                          className="bg-secondary h-1 rounded-full" 
                          style={{ width: `${voice.prosodyFeatures.expressiveness * 100}%` }}
                        ></div>
                      </div>
                    </div>
                    
                    {/* Actions */}
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleVoicePreview(voice);
                        }}
                        className="flex-1"
                        data-testid={`button-preview-${voice.id}`}
                      >
                        {isPlaying ? (
                          <PauseIcon className="w-4 h-4 mr-1" />
                        ) : (
                          <PlayIcon className="w-4 h-4 mr-1" />
                        )}
                        {isPlaying ? 'Stop' : 'Preview'}
                      </Button>
                      
                      <Button
                        variant={isSelected ? "default" : "outline"}
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onVoiceSelect(voice.id);
                        }}
                        data-testid={`button-select-${voice.id}`}
                      >
                        {isSelected ? 'Selected' : 'Select'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
        
        {sortedVoices.length === 0 && !isLoading && (
          <Card>
            <CardContent className="p-8 text-center">
              <VolumeIcon className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No voices found</h3>
              <p className="text-muted-foreground">
                Try adjusting your filters to see more voice options.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}