import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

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
  const [isMuted, setIsMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  // Keyboard shortcuts handler
  const handleKeyPress = useCallback((event: KeyboardEvent) => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;

    // Prevent default browser behavior for media keys
    const mediaKeys = ['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyM', 'KeyF'];
    if (mediaKeys.includes(event.code)) {
      event.preventDefault();
    }

    switch (event.code) {
      case 'Space':
      case 'KeyK':
        togglePlayPause();
        break;
      case 'ArrowLeft':
        // Skip backward 10 seconds
        video.currentTime = Math.max(0, video.currentTime - 10);
        toast({ title: "Skipped back 10 seconds", duration: 1000 });
        break;
      case 'ArrowRight':
        // Skip forward 10 seconds
        video.currentTime = Math.min(video.duration, video.currentTime + 10);
        toast({ title: "Skipped forward 10 seconds", duration: 1000 });
        break;
      case 'ArrowUp':
        // Volume up
        const newVolumeUp = Math.min(1, volume + 0.1);
        setVolume(newVolumeUp);
        video.volume = newVolumeUp;
        toast({ title: `Volume: ${Math.round(newVolumeUp * 100)}%`, duration: 1000 });
        break;
      case 'ArrowDown':
        // Volume down
        const newVolumeDown = Math.max(0, volume - 0.1);
        setVolume(newVolumeDown);
        video.volume = newVolumeDown;
        toast({ title: `Volume: ${Math.round(newVolumeDown * 100)}%`, duration: 1000 });
        break;
      case 'KeyM':
        // Mute/unmute
        toggleMute();
        break;
      case 'KeyF':
        // Toggle fullscreen
        toggleFullscreen();
        break;
      case 'Home':
        // Go to beginning
        video.currentTime = 0;
        toast({ title: "Returned to beginning", duration: 1000 });
        break;
      case 'End':
        // Go to end
        video.currentTime = video.duration;
        toast({ title: "Jumped to end", duration: 1000 });
        break;
    }
  }, [isPlaying, volume, videoUrl]);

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

    const handleVolumeChange = () => {
      setVolume(video.volume);
      setIsMuted(video.muted);
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('volumechange', handleVolumeChange);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    // Add keyboard event listener to container
    const container = containerRef.current;
    if (container) {
      container.addEventListener('keydown', handleKeyPress);
    }

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('volumechange', handleVolumeChange);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      if (container) {
        container.removeEventListener('keydown', handleKeyPress);
      }
    };
  }, [duration, onTimeUpdate, handleKeyPress]);

  const togglePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
      toast({ title: "Video paused", duration: 1000 });
    } else {
      video.play();
      toast({ title: "Video playing", duration: 1000 });
    }
    setIsPlaying(!isPlaying);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = !video.muted;
    setIsMuted(video.muted);
    toast({ 
      title: video.muted ? "Video muted" : "Video unmuted", 
      duration: 1000 
    });
  };

  const toggleFullscreen = async () => {
    const container = containerRef.current;
    if (!container) return;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        toast({ title: "Exited fullscreen", duration: 1000 });
      } else {
        await container.requestFullscreen();
        toast({ title: "Entered fullscreen", duration: 1000 });
      }
    } catch (error) {
      toast({ 
        title: "Fullscreen not available", 
        variant: "destructive",
        duration: 2000 
      });
    }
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
    <div 
      ref={containerRef}
      className="flex-1 bg-black relative focus-within:outline-none" 
      data-testid="video-preview"
      tabIndex={0}
      role="application"
      aria-label="Video player with keyboard controls. Press Space to play/pause, arrow keys to seek and adjust volume, M to mute, F for fullscreen"
      onFocus={() => setShowControls(true)}
      onMouseEnter={() => setShowControls(true)}
      onMouseLeave={() => setShowControls(false)}
    >
      {videoUrl ? (
        <video
          ref={videoRef}
          src={videoUrl}
          className="w-full h-full object-contain"
          data-testid="video-player"
          aria-label={`Video player. Duration: ${formatTime(duration || 0)}. Current time: ${formatTime(currentProgress)}`}
          aria-describedby="video-controls-help"
        />
      ) : (
        <div 
          className="w-full h-full flex items-center justify-center"
          role="status"
          aria-label="No video loaded"
        >
          <div className="text-center text-white/60">
            <i className="fas fa-video text-4xl mb-4" aria-hidden="true"></i>
            <p>No video uploaded</p>
          </div>
        </div>
      )}

      {/* Keyboard shortcuts help (screen reader only) */}
      <div id="video-controls-help" className="sr-only">
        Keyboard shortcuts: Space or K to play/pause, Left/Right arrows to seek, Up/Down arrows for volume, M to mute, F for fullscreen, Home/End to jump to start/end
      </div>

      {/* Video Controls Overlay */}
      {showControls && (
        <div 
          className="absolute bottom-4 left-4 right-4" 
          data-testid="video-controls"
          role="toolbar"
          aria-label="Video player controls"
        >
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
                    aria-label={`Seek video. Current time: ${formatTime(currentProgress)} of ${formatTime(duration)}`}
                    aria-valuetext={`${formatTime(currentProgress)} of ${formatTime(duration)}`}
                  />
                  <div 
                    className="absolute left-0 top-0 h-full bg-primary rounded-full"
                    style={{ width: `${(currentProgress / duration) * 100}%` }}
                    aria-hidden="true"
                  />
                  <div 
                    className="timeline-marker"
                    style={{ left: `${(currentProgress / duration) * 100}%` }}
                    aria-hidden="true"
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
                  aria-label={isPlaying ? "Pause video (Space)" : "Play video (Space)"}
                >
                  <i 
                    className={`fas ${isPlaying ? 'fa-pause' : 'fa-play'} text-sm ${!isPlaying ? 'ml-0.5' : ''}`}
                    aria-hidden="true"
                  ></i>
                </Button>
                <span 
                  className="text-sm text-white" 
                  data-testid="text-time-display"
                  aria-live="polite"
                  aria-label={`Current time: ${formatTime(currentProgress)} of ${formatTime(duration || 0)}`}
                >
                  {formatTime(currentProgress)} / {formatTime(duration || 0)}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  size="sm"
                  variant="ghost"
                  className="w-8 h-8 text-white hover:bg-white/20"
                  onClick={toggleMute}
                  data-testid="button-volume"
                  aria-label={isMuted ? "Unmute video (M)" : "Mute video (M)"}
                >
                  <i 
                    className={`fas ${isMuted || volume === 0 ? 'fa-volume-mute' : 'fa-volume-up'} text-xs`}
                    aria-hidden="true"
                  ></i>
                </Button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={volume}
                  onChange={handleVolumeChange}
                  className="w-20 h-1"
                  data-testid="input-volume"
                  aria-label={`Volume: ${Math.round(volume * 100)}%. Use Up/Down arrow keys to adjust`}
                  aria-valuetext={`${Math.round(volume * 100)}%`}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  className="w-8 h-8 text-white hover:bg-white/20"
                  onClick={toggleFullscreen}
                  data-testid="button-fullscreen"
                  aria-label={isFullscreen ? "Exit fullscreen (F)" : "Enter fullscreen (F)"}
                >
                  <i 
                    className={`fas ${isFullscreen ? 'fa-compress' : 'fa-expand'} text-xs`}
                    aria-hidden="true"
                  ></i>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}