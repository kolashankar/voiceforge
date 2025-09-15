import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmotionIndicator } from "@/components/audio/analysis/emotion/indicator";
import { ProsodyAdjuster } from "@/components/audio/controls/prosody/adjuster";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { CaptionSegment } from "@shared/schema";

interface CaptionSegmentEditorProps {
  segment: CaptionSegment;
  projectId: string;
}

interface ProsodySettings {
  pitch: number;
  speed: number;
  energy: number;
}

const voices = [
  { id: 'emma-professional', name: 'Emma (Professional Female)', gender: 'female' },
  { id: 'james-confident', name: 'James (Confident Male)', gender: 'male' },
  { id: 'sarah-energetic', name: 'Sarah (Energetic Female)', gender: 'female' },
  { id: 'david-calm', name: 'David (Calm Male)', gender: 'male' },
  { id: 'lisa-cheerful', name: 'Lisa (Cheerful Female)', gender: 'female' },
];

export function CaptionSegmentEditor({ segment, projectId }: CaptionSegmentEditorProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [translatedText, setTranslatedText] = useState(segment.translatedText || '');
  const [selectedVoice, setSelectedVoice] = useState(segment.voiceId || '');
  const [prosodySettings, setProsodySettings] = useState<ProsodySettings>(
    segment.prosodySettings as ProsodySettings || { pitch: 1.0, speed: 1.0, energy: 50 }
  );
  const [isPlaying, setIsPlaying] = useState(false);

  const updateSegmentMutation = useMutation({
    mutationFn: async (updates: Partial<CaptionSegment>) => {
      const response = await apiRequest("PUT", `/api/captions/${segment.id}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'captions'] });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const synthesizeSpeechMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/captions/${segment.id}/synthesize`, {
        text: translatedText,
        voiceId: selectedVoice,
        prosodySettings,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Speech Synthesized",
        description: "Voice synthesis completed successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'captions'] });
    },
    onError: (error: any) => {
      toast({
        title: "Synthesis Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updateSegmentMutation.mutate({
      translatedText,
      voiceId: selectedVoice,
      prosodySettings,
    });
  };

  const handlePlaySegment = () => {
    setIsPlaying(true);
    // Simulate audio playback
    setTimeout(() => setIsPlaying(false), 3000);
  };

  const handlePreviewVoice = () => {
    if (!translatedText.trim()) {
      toast({
        title: "No Text",
        description: "Please enter text to preview the voice.",
        variant: "destructive",
      });
      return;
    }
    
    synthesizeSpeechMutation.mutate();
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const startTime = parseFloat(segment.startTime as string);
  const endTime = parseFloat(segment.endTime as string);

  return (
    <Card className="hover:border-primary/50 transition-colors" data-testid={`card-segment-${segment.id}`}>
      <CardContent className="p-4">
        <div className="space-y-4">
          {/* Segment Header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-3">
              <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-1 rounded" data-testid="text-segment-time">
                {formatTime(startTime)} - {formatTime(endTime)}
              </span>
              <EmotionIndicator
                emotion={segment.emotionType || 'neutral'}
                confidence={parseFloat(segment.emotionConfidence as string || '0.5')}
              />
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handlePlaySegment}
              disabled={isPlaying}
              data-testid="button-play-segment"
            >
              <i className={`fas ${isPlaying ? 'fa-pause' : 'fa-play'} text-xs`}></i>
            </Button>
          </div>

          {/* Original Text */}
          <div>
            <label className="text-xs text-muted-foreground uppercase tracking-wider">
              Original Text
            </label>
            <p className="text-sm text-foreground mt-1 p-2 bg-muted rounded" data-testid="text-original">
              {segment.originalText}
            </p>
          </div>

          {/* Translation */}
          <div>
            <label className="text-xs text-muted-foreground uppercase tracking-wider">
              Translation
            </label>
            <Textarea
              value={translatedText}
              onChange={(e) => setTranslatedText(e.target.value)}
              className="mt-1 resize-none"
              rows={2}
              placeholder="Enter translation..."
              data-testid="textarea-translation"
            />
          </div>

          {/* Voice Selection */}
          <div>
            <label className="text-xs text-muted-foreground uppercase tracking-wider">
              Voice Selection
            </label>
            <div className="flex items-center space-x-3 mt-2">
              <Select value={selectedVoice} onValueChange={setSelectedVoice}>
                <SelectTrigger className="flex-1" data-testid="select-voice">
                  <SelectValue placeholder="Select a voice" />
                </SelectTrigger>
                <SelectContent>
                  {voices.map((voice) => (
                    <SelectItem key={voice.id} value={voice.id}>
                      {voice.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="sm"
                onClick={handlePreviewVoice}
                disabled={synthesizeSpeechMutation.isPending || !translatedText.trim()}
                data-testid="button-preview-voice"
              >
                {synthesizeSpeechMutation.isPending ? (
                  <>
                    <div className="animate-spin w-3 h-3 border-2 border-current border-t-transparent rounded-full mr-1" />
                    Processing
                  </>
                ) : (
                  <>
                    <i className="fas fa-play mr-1"></i>
                    Preview
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Prosody Controls */}
          <ProsodyAdjuster
            settings={prosodySettings}
            onChange={setProsodySettings}
            emotion={segment.emotionType || 'neutral'}
          />

          {/* Action Buttons */}
          <div className="flex justify-end space-x-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSave}
              disabled={updateSegmentMutation.isPending}
              data-testid="button-save-segment"
            >
              {updateSegmentMutation.isPending ? (
                <>
                  <div className="animate-spin w-3 h-3 border-2 border-current border-t-transparent rounded-full mr-1" />
                  Saving
                </>
              ) : (
                <>
                  <i className="fas fa-save mr-1"></i>
                  Save
                </>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
