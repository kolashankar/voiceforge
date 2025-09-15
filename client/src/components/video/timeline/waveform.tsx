import { useEffect, useRef } from "react";
import type { CaptionSegment } from "@shared/schema";

interface WaveformVisualizationProps {
  projectId: string;
  segments: CaptionSegment[];
  currentTime?: number;
  onTimeClick?: (time: number) => void;
}

export function WaveformVisualization({ 
  projectId, 
  segments, 
  currentTime = 0, 
  onTimeClick 
}: WaveformVisualizationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const waveformData = useRef<number[]>([]);

  useEffect(() => {
    // Generate synthetic waveform data for visualization
    // In production, this would be generated from actual audio analysis
    const generateWaveformData = () => {
      const data: number[] = [];
      for (let i = 0; i < 200; i++) {
        // Generate varying heights with some segments having higher energy
        let height = Math.random() * 0.8 + 0.2;
        
        // Add some variation based on segments (higher energy for certain emotions)
        segments.forEach(segment => {
          const startTime = parseFloat(segment.startTime as string);
          const endTime = parseFloat(segment.endTime as string);
          const segmentPosition = (startTime / (segments.length > 0 ? Math.max(...segments.map(s => parseFloat(s.endTime as string))) : 100)) * 200;
          
          if (Math.abs(i - segmentPosition) < 10) {
            if (segment.emotionType === 'excited' || segment.emotionType === 'happy') {
              height *= 1.3;
            } else if (segment.emotionType === 'angry') {
              height *= 1.5;
            }
          }
        });
        
        data.push(Math.min(height, 1));
      }
      return data;
    };

    waveformData.current = generateWaveformData();
    drawWaveform();
  }, [segments]);

  useEffect(() => {
    drawWaveform();
  }, [currentTime]);

  const drawWaveform = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);

    // Draw waveform bars
    const barWidth = width / waveformData.current.length;
    
    waveformData.current.forEach((amplitude, index) => {
      const barHeight = amplitude * height * 0.8;
      const x = index * barWidth;
      const y = (height - barHeight) / 2;

      // Create gradient for bars
      const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
      gradient.addColorStop(0, 'hsl(243 75% 59%)');
      gradient.addColorStop(1, 'hsl(158 64% 52%)');

      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, barWidth - 1, barHeight);
    });

    // Draw current time indicator
    if (segments.length > 0) {
      const maxTime = Math.max(...segments.map(s => parseFloat(s.endTime as string)));
      const timelinePosition = (currentTime / maxTime) * width;
      
      ctx.fillStyle = 'hsl(38 92% 50%)';
      ctx.fillRect(timelinePosition - 1, 0, 2, height);
    }

    // Draw segment markers
    segments.forEach((segment, index) => {
      const maxTime = Math.max(...segments.map(s => parseFloat(s.endTime as string)));
      const startPos = (parseFloat(segment.startTime as string) / maxTime) * width;
      const endPos = (parseFloat(segment.endTime as string) / maxTime) * width;

      // Draw segment boundary
      ctx.strokeStyle = 'hsl(38 92% 50% / 0.5)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(startPos, 0);
      ctx.lineTo(startPos, height);
      ctx.stroke();

      // Draw emotion indicator
      const emotionColors = {
        happy: 'hsl(158 64% 52%)',
        neutral: 'hsl(215 20% 65%)',
        sad: 'hsl(221 83% 53%)',
        excited: 'hsl(38 92% 50%)',
        angry: 'hsl(0 62% 50%)',
      };

      ctx.fillStyle = emotionColors[segment.emotionType as keyof typeof emotionColors] || emotionColors.neutral;
      ctx.fillRect(startPos, height - 4, endPos - startPos, 4);
    });

    ctx.setLineDash([]);
  };

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onTimeClick || segments.length === 0) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const clickPosition = x / canvas.width;
    
    const maxTime = Math.max(...segments.map(s => parseFloat(s.endTime as string)));
    const clickTime = clickPosition * maxTime;
    
    onTimeClick(clickTime);
  };

  return (
    <div className="h-32 bg-card border-t border-border p-4" data-testid="waveform-visualization">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-medium text-foreground">Audio Analysis</h3>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <span className="text-xs text-muted-foreground">Original</span>
            <div className="w-4 h-2 bg-primary rounded-full"></div>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-xs text-muted-foreground">Dubbed</span>
            <div className="w-4 h-2 bg-secondary rounded-full"></div>
          </div>
        </div>
      </div>
      
      <canvas
        ref={canvasRef}
        width={800}
        height={64}
        className="w-full h-16 cursor-pointer rounded"
        onClick={handleCanvasClick}
        data-testid="canvas-waveform"
      />
    </div>
  );
}
