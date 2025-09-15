import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useRealtimeUpdates } from "@/hooks/websocket/use-realtime-updates";

interface ProcessingStatusMonitorProps {
  projectId: string;
  status: string;
  progress: number;
  onPause?: () => void;
  onStop?: () => void;
  onRetry?: () => void;
}

const statusConfig = {
  draft: {
    color: 'text-muted-foreground',
    bgColor: 'bg-muted-foreground/10',
    icon: 'fas fa-edit',
    label: 'Draft',
    description: 'Project is ready for editing',
  },
  processing: {
    color: 'text-accent',
    bgColor: 'bg-accent/10',
    icon: 'fas fa-spinner fa-spin',
    label: 'Processing',
    description: 'AI is analyzing and processing your video',
  },
  completed: {
    color: 'text-secondary',
    bgColor: 'bg-secondary/10',
    icon: 'fas fa-check-circle',
    label: 'Completed',
    description: 'Video processing completed successfully',
  },
  error: {
    color: 'text-destructive',
    bgColor: 'bg-destructive/10',
    icon: 'fas fa-exclamation-triangle',
    label: 'Error',
    description: 'An error occurred during processing',
  },
  paused: {
    color: 'text-muted-foreground',
    bgColor: 'bg-muted-foreground/10',
    icon: 'fas fa-pause',
    label: 'Paused',
    description: 'Processing has been paused',
  },
};

const processingSteps = [
  { id: 'upload', label: 'Video Upload', weight: 10 },
  { id: 'audio_extraction', label: 'Audio Extraction', weight: 15 },
  { id: 'speech_recognition', label: 'Speech Recognition', weight: 25 },
  { id: 'emotion_analysis', label: 'Emotion Analysis', weight: 20 },
  { id: 'translation', label: 'Translation', weight: 15 },
  { id: 'voice_synthesis', label: 'Voice Synthesis', weight: 10 },
  { id: 'video_rendering', label: 'Video Rendering', weight: 5 },
];

export function ProcessingStatusMonitor({ 
  projectId, 
  status, 
  progress,
  onPause,
  onStop,
  onRetry 
}: ProcessingStatusMonitorProps) {
  const { connectionStatus, lastMessage } = useRealtimeUpdates(projectId);
  
  const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.draft;
  
  const getCurrentStep = () => {
    let currentProgress = 0;
    for (let i = 0; i < processingSteps.length; i++) {
      currentProgress += processingSteps[i].weight;
      if (progress <= currentProgress) {
        return {
          current: processingSteps[i],
          currentIndex: i,
          stepProgress: ((progress - (currentProgress - processingSteps[i].weight)) / processingSteps[i].weight) * 100,
        };
      }
    }
    return {
      current: processingSteps[processingSteps.length - 1],
      currentIndex: processingSteps.length - 1,
      stepProgress: 100,
    };
  };

  const { current, currentIndex, stepProgress } = getCurrentStep();

  const isProcessing = status === 'processing';
  const isCompleted = status === 'completed';
  const isError = status === 'error';
  const isPaused = status === 'paused';

  return (
    <Card className="border-t border-border" data-testid="processing-status-monitor">
      <CardContent className="p-4">
        <div className="space-y-4">
          {/* Status Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className={`w-3 h-3 rounded-full ${config.bgColor} flex items-center justify-center`}>
                <i className={`${config.icon} ${config.color} text-xs`}></i>
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-medium text-foreground" data-testid="text-status-label">
                    {config.label}
                  </span>
                  {connectionStatus === 'connected' && (
                    <Badge variant="outline" className="text-xs">
                      Live
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{config.description}</p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center space-x-2">
              {isProcessing && (
                <>
                  {onPause && (
                    <Button variant="outline" size="sm" onClick={onPause} data-testid="button-pause-processing">
                      <i className="fas fa-pause mr-2"></i>
                      Pause
                    </Button>
                  )}
                  {onStop && (
                    <Button variant="destructive" size="sm" onClick={onStop} data-testid="button-stop-processing">
                      <i className="fas fa-stop mr-2"></i>
                      Stop
                    </Button>
                  )}
                </>
              )}
              
              {isError && onRetry && (
                <Button variant="outline" size="sm" onClick={onRetry} data-testid="button-retry-processing">
                  <i className="fas fa-redo mr-2"></i>
                  Retry
                </Button>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          {(isProcessing || isPaused) && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-foreground">{current.label}</span>
                <span className="text-muted-foreground" data-testid="text-progress-percentage">
                  {Math.round(progress)}%
                </span>
              </div>
              <Progress 
                value={progress} 
                className="h-2"
                data-testid="progress-processing"
              />
              
              {/* Current Step Progress */}
              <div className="text-xs text-muted-foreground">
                Step {currentIndex + 1} of {processingSteps.length}: {Math.round(stepProgress)}% complete
              </div>
            </div>
          )}

          {/* Processing Steps */}
          {(isProcessing || isPaused || isCompleted) && (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
              {processingSteps.map((step, index) => {
                const isStepCompleted = index < currentIndex || (index === currentIndex && stepProgress === 100);
                const isStepCurrent = index === currentIndex;
                const isStepPending = index > currentIndex;

                return (
                  <div
                    key={step.id}
                    className={`text-center p-2 rounded-lg border transition-colors ${
                      isStepCompleted 
                        ? 'border-secondary bg-secondary/10 text-secondary' 
                        : isStepCurrent
                        ? 'border-accent bg-accent/10 text-accent'
                        : 'border-border bg-muted/50 text-muted-foreground'
                    }`}
                    data-testid={`step-${step.id}`}
                  >
                    <div className="flex justify-center mb-1">
                      {isStepCompleted ? (
                        <i className="fas fa-check text-sm"></i>
                      ) : isStepCurrent ? (
                        <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <i className="fas fa-circle text-xs opacity-50"></i>
                      )}
                    </div>
                    <div className="text-xs font-medium leading-tight">
                      {step.label}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Error Details */}
          {isError && lastMessage?.error && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
              <div className="flex items-start space-x-2">
                <i className="fas fa-exclamation-triangle text-destructive text-sm mt-0.5"></i>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-destructive">Processing Error</div>
                  <div className="text-xs text-destructive/80 mt-1">
                    {lastMessage.error}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Success Message */}
          {isCompleted && (
            <div className="bg-secondary/10 border border-secondary/20 rounded-lg p-3">
              <div className="flex items-center space-x-2">
                <i className="fas fa-check-circle text-secondary"></i>
                <div className="text-sm text-foreground">
                  Video processing completed successfully! Your dubbed video is ready.
                </div>
              </div>
            </div>
          )}

          {/* Processing Details */}
          {(isProcessing || isPaused) && (
            <div className="text-xs text-muted-foreground space-y-1">
              <div>Current operation: {current.label}</div>
              {lastMessage?.details && (
                <div>Details: {lastMessage.details}</div>
              )}
              <div>Connection status: {connectionStatus}</div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
