import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";

interface VideoPreviewProps {
  videoUrl?: string;
  currentTime: number;
  duration?: number;
  onTimeUpdate?: (time: number) => void;
}

export function VideoPreview({ videoUrl, currentTime, duration, onTimeUpdate }: VideoPreviewProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [currentProgress, setCurrentProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      setCurrentProgress(video.currentTime);
      onTimeUpdate?.(video.currentTime);
    };

    const handleLoadedMetadata = () => {
      if (duration && video.duration !== duration) {
        // Update duration if needed
      }
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
    };
  }, [duration, onTimeUpdate]);

  const togglePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
    } else {
      video.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;

    const newTime = parseFloat(event.target.value);
    video.currentTime = newTime;
    setCurrentProgress(newTime);
  };

  const handleVolumeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;

    const newVolume = parseFloat(event.target.value);
    video.volume = newVolume;
    setVolume(newVolume);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex-1 bg-black relative" data-testid="video-preview">
      {videoUrl ? (
        <video
          ref={videoRef}
          src={videoUrl}
          className="w-full h-full object-contain"
          data-testid="video-player"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <div className="text-center text-white/60">
            <i className="fas fa-video text-4xl mb-4"></i>
            <p>No video uploaded</p>
          </div>
        </div>
      )}

      {/* Video Controls Overlay */}
      <div className="absolute bottom-4 left-4 right-4" data-testid="video-controls">
        <div className="bg-black/80 backdrop-blur-sm rounded-lg p-4">
          {/* Timeline */}
          <div className="relative h-2 bg-white/20 rounded-full mb-3">
            {videoUrl && duration && (
              <>
                <input
                  type="range"
                  min="0"
                  max={duration}
                  value={currentProgress}
                  onChange={handleSeek}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  data-testid="input-seek"
                />
                <div 
                  className="absolute left-0 top-0 h-full bg-primary rounded-full"
                  style={{ width: `${(currentProgress / duration) * 100}%` }}
                />
                <div 
                  className="timeline-marker"
                  style={{ left: `${(currentProgress / duration) * 100}%` }}
                />
              </>
            )}
          </div>
          
          {/* Playback Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Button
                size="sm"
                className="w-10 h-10 rounded-full bg-primary hover:bg-primary/90"
                onClick={togglePlayPause}
                disabled={!videoUrl}
                data-testid="button-play-pause"
              >
                <i className={`fas ${isPlaying ? 'fa-pause' : 'fa-play'} text-sm ${!isPlaying ? 'ml-0.5' : ''}`}></i>
              </Button>
              <span className="text-sm text-white" data-testid="text-time-display">
                {formatTime(currentProgress)} / {formatTime(duration || 0)}
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                size="sm"
                variant="ghost"
                className="w-8 h-8 text-white hover:bg-white/20"
                data-testid="button-volume"
              >
                <i className={`fas ${volume === 0 ? 'fa-volume-mute' : 'fa-volume-up'} text-xs`}></i>
              </Button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={volume}
                onChange={handleVolumeChange}
                className="w-16 h-1"
                data-testid="input-volume"
              />
              <Button
                size="sm"
                variant="ghost"
                className="w-8 h-8 text-white hover:bg-white/20"
                data-testid="button-fullscreen"
              >
                <i className="fas fa-expand text-xs"></i>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
