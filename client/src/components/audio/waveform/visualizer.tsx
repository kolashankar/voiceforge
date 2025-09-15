import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { PlayIcon, PauseIcon, VolumeIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react";

interface WaveformData {
  peaks: number[];
  rms: number[];
  duration: number;
  sampleRate: number;
}

interface WaveformVisualizerProps {
  audioUrl: string;
  waveformData?: WaveformData;
  isPlaying?: boolean;
  currentTime?: number;
  onTimeSeek?: (time: number) => void;
  onPlayPause?: () => void;
  showControls?: boolean;
  height?: number;
  emotionData?: Array<{
    startTime: number;
    endTime: number;
    emotion: string;
    intensity: number;
  }>;
}

export function WaveformVisualizer({
  audioUrl,
  waveformData,
  isPlaying = false,
  currentTime = 0,
  onTimeSeek,
  onPlayPause,
  showControls = true,
  height = 200,
  emotionData = []
}: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [volume, setVolume] = useState(0.7);
  const [isLoading, setIsLoading] = useState(true);
  const [localWaveformData, setLocalWaveformData] = useState<WaveformData | null>(null);

  // Generate waveform data if not provided
  useEffect(() => {
    if (!waveformData && audioUrl) {
      generateWaveformFromAudio(audioUrl);
    } else {
      setLocalWaveformData(waveformData || null);
      setIsLoading(false);
    }
  }, [audioUrl, waveformData]);

  const generateWaveformFromAudio = async (url: string) => {
    try {
      setIsLoading(true);
      
      // In a real implementation, this would decode the audio file
      // For now, we'll generate mock waveform data
      const mockPeaks = Array.from({ length: 1000 }, (_, i) => 
        Math.sin(i * 0.01) * Math.random() * 0.8 + 0.1
      );
      
      const mockRms = Array.from({ length: 1000 }, (_, i) => 
        Math.abs(Math.sin(i * 0.005)) * Math.random() * 0.6 + 0.05
      );

      setLocalWaveformData({
        peaks: mockPeaks,
        rms: mockRms,
        duration: 60, // Mock 60 seconds
        sampleRate: 44100
      });
    } catch (error) {
      console.error('Failed to generate waveform:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Draw waveform on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    
    if (!canvas || !container || !localWaveformData) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    // Clear canvas
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(0, 0, rect.width, height);

    drawWaveform(ctx, rect.width, height);
  }, [localWaveformData, zoom, currentTime, emotionData, height]);

  const drawWaveform = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    if (!localWaveformData) return;

    const { peaks, duration } = localWaveformData;
    const samplesPerPixel = Math.max(1, Math.floor(peaks.length / (width * zoom)));
    const centerY = height / 2;

    // Draw emotion background regions
    emotionData.forEach(emotion => {
      const startX = (emotion.startTime / duration) * width * zoom;
      const endX = (emotion.endTime / duration) * width * zoom;
      const emotionWidth = endX - startX;
      
      ctx.fillStyle = getEmotionColor(emotion.emotion, 0.1);
      ctx.fillRect(startX, 0, emotionWidth, height);
      
      // Emotion label
      if (emotionWidth > 50) {
        ctx.fillStyle = getEmotionColor(emotion.emotion, 0.8);
        ctx.font = '12px Arial';
        ctx.fillText(emotion.emotion, startX + 5, 20);
      }
    });

    // Draw waveform peaks
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = 0; x < width * zoom; x++) {
      const sampleIndex = Math.floor(x * samplesPerPixel);
      if (sampleIndex >= peaks.length) break;

      const peak = peaks[sampleIndex];
      const peakHeight = peak * (centerY - 10);
      
      if (x === 0) {
        ctx.moveTo(x, centerY - peakHeight);
      } else {
        ctx.lineTo(x, centerY - peakHeight);
      }
    }
    
    // Draw bottom half (mirrored)
    for (let x = width * zoom - 1; x >= 0; x--) {
      const sampleIndex = Math.floor(x * samplesPerPixel);
      if (sampleIndex >= peaks.length) continue;

      const peak = peaks[sampleIndex];
      const peakHeight = peak * (centerY - 10);
      ctx.lineTo(x, centerY + peakHeight);
    }
    
    ctx.closePath();
    ctx.fillStyle = '#3b82f6';
    ctx.globalAlpha = 0.3;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();

    // Draw RMS (average volume) line
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    for (let x = 0; x < width * zoom; x++) {
      const sampleIndex = Math.floor(x * samplesPerPixel);
      if (sampleIndex >= localWaveformData.rms.length) break;

      const rms = localWaveformData.rms[sampleIndex];
      const rmsY = centerY - (rms * (centerY - 10));
      
      if (x === 0) {
        ctx.moveTo(x, rmsY);
      } else {
        ctx.lineTo(x, rmsY);
      }
    }
    ctx.stroke();

    // Draw playhead
    const playheadX = (currentTime / duration) * width * zoom;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playheadX, 0);
    ctx.lineTo(playheadX, height);
    ctx.stroke();

    // Draw time markers
    ctx.fillStyle = '#6b7280';
    ctx.font = '10px Arial';
    const timeInterval = Math.max(1, Math.floor(duration / 10));
    
    for (let time = 0; time <= duration; time += timeInterval) {
      const x = (time / duration) * width * zoom;
      const minutes = Math.floor(time / 60);
      const seconds = Math.floor(time % 60);
      const timeLabel = `${minutes}:${seconds.toString().padStart(2, '0')}`;
      
      ctx.fillText(timeLabel, x + 2, height - 5);
      
      // Time marker line
      ctx.strokeStyle = '#d1d5db';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, height - 20);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
  };

  const getEmotionColor = (emotion: string, alpha: number = 1): string => {
    const colors: Record<string, string> = {
      happy: `rgba(251, 191, 36, ${alpha})`,
      sad: `rgba(59, 130, 246, ${alpha})`,
      excited: `rgba(249, 115, 22, ${alpha})`,
      angry: `rgba(239, 68, 68, ${alpha})`,
      neutral: `rgba(107, 114, 128, ${alpha})`,
      calm: `rgba(34, 197, 94, ${alpha})`,
      surprised: `rgba(168, 85, 247, ${alpha})`,
      fearful: `rgba(99, 102, 241, ${alpha})`
    };
    return colors[emotion] || colors.neutral;
  };

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!localWaveformData || !onTimeSeek) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const time = (x / rect.width) * localWaveformData.duration / zoom;
    
    onTimeSeek(Math.max(0, Math.min(time, localWaveformData.duration)));
  };

  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-4">
          <div className="animate-pulse">
            <div className="h-48 bg-gray-200 rounded mb-4"></div>
            <div className="flex justify-between">
              <div className="h-8 bg-gray-200 rounded w-24"></div>
              <div className="h-8 bg-gray-200 rounded w-32"></div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-4 space-y-4">
        {/* Waveform Canvas */}
        <div 
          ref={containerRef} 
          className="relative border rounded-lg overflow-hidden bg-gray-50"
          data-testid="waveform-container"
        >
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="cursor-pointer w-full"
            data-testid="waveform-canvas"
          />
          
          {/* Emotion Legend */}
          {emotionData.length > 0 && (
            <div className="absolute top-2 right-2 bg-white bg-opacity-90 rounded p-2 text-xs">
              <div className="font-semibold mb-1">Emotions:</div>
              {Array.from(new Set(emotionData.map(e => e.emotion))).map(emotion => (
                <div key={emotion} className="flex items-center gap-1">
                  <div 
                    className="w-3 h-3 rounded"
                    style={{ backgroundColor: getEmotionColor(emotion, 0.8) }}
                  ></div>
                  <span className="capitalize">{emotion}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Controls */}
        {showControls && (
          <div className="space-y-3">
            {/* Playback Controls */}
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                size="sm"
                onClick={onPlayPause}
                data-testid="button-play-pause"
              >
                {isPlaying ? (
                  <PauseIcon className="w-4 h-4" />
                ) : (
                  <PlayIcon className="w-4 h-4" />
                )}
              </Button>
              
              <div className="text-sm font-mono">
                {formatTime(currentTime)} / {formatTime(localWaveformData?.duration || 0)}
              </div>
              
              <div className="flex items-center gap-2 ml-auto">
                <VolumeIcon className="w-4 h-4" />
                <Slider
                  value={[volume]}
                  onValueChange={([value]) => setVolume(value)}
                  min={0}
                  max={1}
                  step={0.05}
                  className="w-20"
                  data-testid="slider-volume"
                />
                <span className="text-xs w-8">{Math.round(volume * 100)}%</span>
              </div>
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setZoom(Math.max(0.1, zoom - 0.5))}
                  data-testid="button-zoom-out"
                >
                  <ZoomOutIcon className="w-4 h-4" />
                </Button>
                
                <span className="text-sm font-mono min-w-16 text-center">
                  {zoom.toFixed(1)}x
                </span>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setZoom(Math.min(10, zoom + 0.5))}
                  data-testid="button-zoom-in"
                >
                  <ZoomInIcon className="w-4 h-4" />
                </Button>
              </div>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => setZoom(1)}
                data-testid="button-zoom-reset"
              >
                Reset Zoom
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}