import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface ProsodySettings {
  pitch: number;
  speed: number;
  energy: number;
}

interface ProsodyAdjusterProps {
  settings: ProsodySettings;
  onChange: (settings: ProsodySettings) => void;
  emotion?: string;
  onReset?: () => void;
  showPresets?: boolean;
}

const emotionPresets: Record<string, ProsodySettings> = {
  neutral: { pitch: 1.0, speed: 1.0, energy: 50 },
  happy: { pitch: 1.2, speed: 1.1, energy: 75 },
  excited: { pitch: 1.4, speed: 1.2, energy: 85 },
  sad: { pitch: 0.8, speed: 0.9, energy: 30 },
  angry: { pitch: 0.7, speed: 1.3, energy: 90 },
  calm: { pitch: 0.9, speed: 0.8, energy: 40 },
  surprised: { pitch: 1.3, speed: 1.0, energy: 70 },
};

export function ProsodyAdjuster({ 
  settings, 
  onChange, 
  emotion = 'neutral',
  onReset,
  showPresets = true 
}: ProsodyAdjusterProps) {
  
  const handlePitchChange = (value: number[]) => {
    onChange({ ...settings, pitch: value[0] });
  };

  const handleSpeedChange = (value: number[]) => {
    onChange({ ...settings, speed: value[0] });
  };

  const handleEnergyChange = (value: number[]) => {
    onChange({ ...settings, energy: value[0] });
  };

  const applyPreset = (preset: ProsodySettings) => {
    onChange(preset);
  };

  const resetToDefaults = () => {
    const defaultSettings = emotionPresets[emotion] || emotionPresets.neutral;
    onChange(defaultSettings);
    onReset?.();
  };

  const getPitchLabel = (pitch: number) => {
    if (pitch < 0.8) return 'Very Low';
    if (pitch < 1.0) return 'Low';
    if (pitch < 1.2) return 'Normal';
    if (pitch < 1.5) return 'High';
    return 'Very High';
  };

  const getSpeedLabel = (speed: number) => {
    if (speed < 0.8) return 'Very Slow';
    if (speed < 1.0) return 'Slow';
    if (speed < 1.2) return 'Normal';
    if (speed < 1.5) return 'Fast';
    return 'Very Fast';
  };

  const getEnergyLabel = (energy: number) => {
    if (energy < 20) return 'Very Low';
    if (energy < 40) return 'Low';
    if (energy < 60) return 'Normal';
    if (energy < 80) return 'High';
    return 'Very High';
  };

  return (
    <Card data-testid="prosody-adjuster">
      <CardHeader className="pb-4">
        <CardTitle className="text-sm flex items-center justify-between">
          <span className="flex items-center space-x-2">
            <i className="fas fa-sliders-h text-primary"></i>
            <span>Voice Controls</span>
          </span>
          {emotion && (
            <Badge variant="outline" className="text-xs capitalize">
              {emotion}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* Pitch Control */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="pitch-slider" className="text-sm font-medium">
              Pitch
            </Label>
            <div className="flex items-center space-x-2">
              <span className="text-xs text-muted-foreground" data-testid="text-pitch-value">
                {settings.pitch.toFixed(1)}x
              </span>
              <Badge variant="secondary" className="text-xs">
                {getPitchLabel(settings.pitch)}
              </Badge>
            </div>
          </div>
          <Slider
            id="pitch-slider"
            min={0.5}
            max={2.0}
            step={0.1}
            value={[settings.pitch]}
            onValueChange={handlePitchChange}
            className="w-full"
            data-testid="slider-pitch"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Lower</span>
            <span>Higher</span>
          </div>
        </div>

        {/* Speed Control */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="speed-slider" className="text-sm font-medium">
              Speed
            </Label>
            <div className="flex items-center space-x-2">
              <span className="text-xs text-muted-foreground" data-testid="text-speed-value">
                {settings.speed.toFixed(1)}x
              </span>
              <Badge variant="secondary" className="text-xs">
                {getSpeedLabel(settings.speed)}
              </Badge>
            </div>
          </div>
          <Slider
            id="speed-slider"
            min={0.5}
            max={2.0}
            step={0.1}
            value={[settings.speed]}
            onValueChange={handleSpeedChange}
            className="w-full"
            data-testid="slider-speed"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Slower</span>
            <span>Faster</span>
          </div>
        </div>

        {/* Energy Control */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="energy-slider" className="text-sm font-medium">
              Energy
            </Label>
            <div className="flex items-center space-x-2">
              <span className="text-xs text-muted-foreground" data-testid="text-energy-value">
                {settings.energy}%
              </span>
              <Badge variant="secondary" className="text-xs">
                {getEnergyLabel(settings.energy)}
              </Badge>
            </div>
          </div>
          <Slider
            id="energy-slider"
            min={0}
            max={100}
            step={5}
            value={[settings.energy]}
            onValueChange={handleEnergyChange}
            className="w-full"
            data-testid="slider-energy"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Calm</span>
            <span>Energetic</span>
          </div>
        </div>

        {/* Emotion Presets */}
        {showPresets && (
          <div className="space-y-3">
            <Label className="text-sm font-medium">Quick Presets</Label>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(emotionPresets).map(([emotionName, preset]) => (
                <Button
                  key={emotionName}
                  variant="outline"
                  size="sm"
                  onClick={() => applyPreset(preset)}
                  className={`text-xs capitalize ${emotion === emotionName ? 'border-primary' : ''}`}
                  data-testid={`button-preset-${emotionName}`}
                >
                  {emotionName}
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Reset Button */}
        <div className="pt-2 border-t border-border">
          <Button
            variant="ghost"
            size="sm"
            onClick={resetToDefaults}
            className="w-full text-xs"
            data-testid="button-reset-prosody"
          >
            <i className="fas fa-undo mr-2"></i>
            Reset to {emotion} defaults
          </Button>
        </div>

        {/* Real-time Indicators */}
        <div className="bg-muted p-3 rounded-lg space-y-2">
          <div className="text-xs font-medium text-foreground">Voice Characteristics</div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="text-center">
              <div className="text-muted-foreground">Tone</div>
              <div className="font-medium text-foreground">
                {settings.pitch > 1.2 ? 'Bright' : settings.pitch < 0.8 ? 'Deep' : 'Natural'}
              </div>
            </div>
            <div className="text-center">
              <div className="text-muted-foreground">Pace</div>
              <div className="font-medium text-foreground">
                {settings.speed > 1.2 ? 'Rapid' : settings.speed < 0.8 ? 'Slow' : 'Normal'}
              </div>
            </div>
            <div className="text-center">
              <div className="text-muted-foreground">Intensity</div>
              <div className="font-medium text-foreground">
                {settings.energy > 70 ? 'High' : settings.energy < 30 ? 'Low' : 'Medium'}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
