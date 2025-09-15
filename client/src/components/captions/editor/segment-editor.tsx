import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { PlayIcon, PauseIcon, SaveIcon, RotateCcwIcon, VolumeIcon } from "lucide-react";
import { AdvancedVoicePicker } from "@/components/voice/selection/advanced-picker";
import { WaveformVisualizer } from "@/components/audio/waveform/visualizer";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface CaptionSegment {
  id: string;
  projectId: string;
  startTime: string;
  endTime: string;
  originalText: string;
  translatedText?: string;
  emotionType?: string;
  emotionConfidence?: string;
  voiceId?: string;
  voiceName?: string;
  prosodySettings?: any;
  audioUrl?: string;
  isProcessed: boolean;
}

interface SegmentEditorProps {
  segment: CaptionSegment;
  isPlaying?: boolean;
  onSegmentUpdate?: (segment: CaptionSegment) => void;
  onPlayPause?: () => void;
  targetLanguage?: string;
  projectId: string;
}

export function SegmentEditor({
  segment,
  isPlaying = false,
  onSegmentUpdate,
  onPlayPause,
  targetLanguage,
  projectId
}: SegmentEditorProps) {
  const [editedText, setEditedText] = useState(segment.translatedText || segment.originalText);
  const [selectedVoiceId, setSelectedVoiceId] = useState(segment.voiceId || '');
  const [emotionSettings, setEmotionSettings] = useState({
    emotion: segment.emotionType || 'neutral',
    intensity: parseFloat(segment.emotionConfidence || '0.7')
  });
  const [prosodySettings, setProsodySettings] = useState({
    pitch: segment.prosodySettings?.pitch || 0,
    speed: segment.prosodySettings?.speed || 1.0,
    volume: segment.prosodySettings?.volume || 0.7,
    energy: segment.prosodySettings?.energy || 0.7
  });
  const [timing, setTiming] = useState({
    startTime: parseFloat(segment.startTime),
    endTime: parseFloat(segment.endTime)
  });
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Track changes
  useEffect(() => {
    const hasTextChanges = editedText !== (segment.translatedText || segment.originalText);
    const hasVoiceChanges = selectedVoiceId !== segment.voiceId;
    const hasEmotionChanges = emotionSettings.emotion !== segment.emotionType;
    const hasProsodyChanges = JSON.stringify(prosodySettings) !== JSON.stringify(segment.prosodySettings);
    const hasTimingChanges = timing.startTime !== parseFloat(segment.startTime) || 
                            timing.endTime !== parseFloat(segment.endTime);
    
    setHasUnsavedChanges(hasTextChanges || hasVoiceChanges || hasEmotionChanges || hasProsodyChanges || hasTimingChanges);
  }, [editedText, selectedVoiceId, emotionSettings, prosodySettings, timing, segment]);

  const updateSegmentMutation = useMutation({
    mutationFn: async (updates: Partial<CaptionSegment>) => {
      return await apiRequest(`/api/captions/${segment.id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'captions'] });
      onSegmentUpdate?.(data.segment);
      setHasUnsavedChanges(false);
      toast({
        title: "Segment updated",
        description: "Your changes have been saved successfully."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update failed",
        description: error.message || "Failed to update segment",
        variant: "destructive"
      });
    }
  });

  const synthesizeAudioMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest(`/api/captions/${segment.id}/synthesize`, {
        method: 'POST',
        body: JSON.stringify({
          text: editedText,
          voiceId: selectedVoiceId,
          emotion: emotionSettings.emotion,
          prosodySettings: {
            ...prosodySettings,
            emotionIntensity: emotionSettings.intensity
          }
        })
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'captions'] });
      onSegmentUpdate?.({ ...segment, audioUrl: data.audioUrl, isProcessed: true });
      toast({
        title: "Audio generated",
        description: "New audio has been synthesized for this segment."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Synthesis failed",
        description: error.message || "Failed to generate audio",
        variant: "destructive"
      });
    }
  });

  const handleSaveChanges = () => {
    const updates: Partial<CaptionSegment> = {
      translatedText: editedText,
      startTime: timing.startTime.toString(),
      endTime: timing.endTime.toString(),
      emotionType: emotionSettings.emotion,
      emotionConfidence: emotionSettings.intensity.toString(),
      prosodySettings,
      isProcessed: false // Mark as needing reprocessing
    };

    if (selectedVoiceId !== segment.voiceId) {
      updates.voiceId = selectedVoiceId;
    }

    updateSegmentMutation.mutate(updates);
  };

  const handleGenerateAudio = async () => {
    if (!selectedVoiceId) {
      toast({
        title: "Voice required",
        description: "Please select a voice before generating audio.",
        variant: "destructive"
      });
      return;
    }

    setIsGenerating(true);
    try {
      // Save changes first if there are any
      if (hasUnsavedChanges) {
        await updateSegmentMutation.mutateAsync({
          translatedText: editedText,
          emotionType: emotionSettings.emotion,
          emotionConfidence: emotionSettings.intensity.toString(),
          prosodySettings,
          voiceId: selectedVoiceId
        });
      }
      
      // Then synthesize audio
      await synthesizeAudioMutation.mutateAsync();
    } finally {
      setIsGenerating(false);
    }
  };

  const handleResetChanges = () => {
    setEditedText(segment.translatedText || segment.originalText);
    setSelectedVoiceId(segment.voiceId || '');
    setEmotionSettings({
      emotion: segment.emotionType || 'neutral',
      intensity: parseFloat(segment.emotionConfidence || '0.7')
    });
    setProsodySettings(segment.prosodySettings || {
      pitch: 0,
      speed: 1.0,
      volume: 0.7,
      energy: 0.7
    });
    setTiming({
      startTime: parseFloat(segment.startTime),
      endTime: parseFloat(segment.endTime)
    });
    setHasUnsavedChanges(false);
  };

  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = (seconds % 60).toFixed(2);
    return `${minutes}:${remainingSeconds.padStart(5, '0')}`;
  };

  const segmentDuration = timing.endTime - timing.startTime;

  return (
    <div className="space-y-6" data-testid={`segment-editor-${segment.id}`}>
      {/* Segment Info Header */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span>Segment {segment.id.slice(-8)}</span>
              <Badge variant={segment.isProcessed ? "default" : "secondary"}>
                {segment.isProcessed ? "Processed" : "Pending"}
              </Badge>
              {hasUnsavedChanges && (
                <Badge variant="outline">Unsaved Changes</Badge>
              )}
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onPlayPause}
                data-testid="button-play-segment"
              >
                {isPlaying ? (
                  <PauseIcon className="w-4 h-4" />
                ) : (
                  <PlayIcon className="w-4 h-4" />
                )}
              </Button>
              
              <span className="text-sm text-muted-foreground">
                {formatTime(timing.startTime)} - {formatTime(timing.endTime)}
                <span className="ml-2">({segmentDuration.toFixed(2)}s)</span>
              </span>
            </div>
          </CardTitle>
        </CardHeader>
        
        <CardContent className="space-y-4">
          {/* Timing Controls */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Start Time (seconds)</label>
              <Input
                type="number"
                step="0.01"
                value={timing.startTime}
                onChange={(e) => setTiming(prev => ({ ...prev, startTime: parseFloat(e.target.value) }))}
                data-testid="input-start-time"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">End Time (seconds)</label>
              <Input
                type="number"
                step="0.01"
                value={timing.endTime}
                onChange={(e) => setTiming(prev => ({ ...prev, endTime: parseFloat(e.target.value) }))}
                data-testid="input-end-time"
              />
            </div>
          </div>

          {/* Original Text */}
          <div>
            <label className="text-sm font-medium mb-2 block">Original Text</label>
            <div className="p-3 bg-muted rounded-md text-sm">
              {segment.originalText}
            </div>
          </div>

          {/* Editable Text */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              {targetLanguage ? `Translated Text (${targetLanguage})` : 'Text'}
            </label>
            <Textarea
              value={editedText}
              onChange={(e) => setEditedText(e.target.value)}
              rows={3}
              placeholder="Enter the text for this segment..."
              data-testid="textarea-segment-text"
            />
          </div>
        </CardContent>
      </Card>

      {/* Emotion & Prosody Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Emotion & Voice Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Emotion Settings */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Emotion</label>
              <Select 
                value={emotionSettings.emotion} 
                onValueChange={(value) => setEmotionSettings(prev => ({ ...prev, emotion: value }))}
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
              <label className="text-sm font-medium mb-2 block">
                Emotion Intensity: {(emotionSettings.intensity * 100).toFixed(0)}%
              </label>
              <Slider
                value={[emotionSettings.intensity]}
                onValueChange={([value]) => setEmotionSettings(prev => ({ ...prev, intensity: value }))}
                min={0}
                max={1}
                step={0.05}
                className="w-full"
                data-testid="slider-emotion-intensity"
              />
            </div>
          </div>

          {/* Prosody Settings */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">
                Pitch: {prosodySettings.pitch > 0 ? '+' : ''}{prosodySettings.pitch}
              </label>
              <Slider
                value={[prosodySettings.pitch]}
                onValueChange={([value]) => setProsodySettings(prev => ({ ...prev, pitch: value }))}
                min={-20}
                max={20}
                step={0.5}
                className="w-full"
                data-testid="slider-pitch"
              />
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">
                Speed: {prosodySettings.speed.toFixed(1)}x
              </label>
              <Slider
                value={[prosodySettings.speed]}
                onValueChange={([value]) => setProsodySettings(prev => ({ ...prev, speed: value }))}
                min={0.25}
                max={4.0}
                step={0.05}
                className="w-full"
                data-testid="slider-speed"
              />
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">
                Volume: {(prosodySettings.volume * 100).toFixed(0)}%
              </label>
              <Slider
                value={[prosodySettings.volume]}
                onValueChange={([value]) => setProsodySettings(prev => ({ ...prev, volume: value }))}
                min={0}
                max={1}
                step={0.05}
                className="w-full"
                data-testid="slider-volume"
              />
            </div>
            
            <div>
              <label className="text-sm font-medium mb-2 block">
                Energy: {(prosodySettings.energy * 100).toFixed(0)}%
              </label>
              <Slider
                value={[prosodySettings.energy]}
                onValueChange={([value]) => setProsodySettings(prev => ({ ...prev, energy: value }))}
                min={0}
                max={1}
                step={0.05}
                className="w-full"
                data-testid="slider-energy"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Voice Selection */}
      <AdvancedVoicePicker
        selectedVoiceId={selectedVoiceId}
        targetEmotion={emotionSettings.emotion}
        text={editedText}
        language={targetLanguage}
        onVoiceSelect={setSelectedVoiceId}
      />

      {/* Waveform Visualization */}
      {segment.audioUrl && (
        <WaveformVisualizer
          audioUrl={segment.audioUrl}
          isPlaying={isPlaying}
          currentTime={0}
          onPlayPause={onPlayPause}
          emotionData={[{
            startTime: 0,
            endTime: segmentDuration,
            emotion: emotionSettings.emotion,
            intensity: emotionSettings.intensity
          }]}
        />
      )}

      {/* Action Buttons */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {hasUnsavedChanges && (
                <Button
                  variant="outline"
                  onClick={handleResetChanges}
                  data-testid="button-reset-changes"
                >
                  <RotateCcwIcon className="w-4 h-4 mr-2" />
                  Reset Changes
                </Button>
              )}
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={handleSaveChanges}
                disabled={!hasUnsavedChanges || updateSegmentMutation.isPending}
                data-testid="button-save-changes"
              >
                <SaveIcon className="w-4 h-4 mr-2" />
                {updateSegmentMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
              
              <Button
                onClick={handleGenerateAudio}
                disabled={isGenerating || !selectedVoiceId}
                data-testid="button-generate-audio"
              >
                <VolumeIcon className="w-4 h-4 mr-2" />
                {isGenerating ? 'Generating...' : 'Generate Audio'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}