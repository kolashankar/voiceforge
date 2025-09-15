import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface EmotionIndicatorProps {
  emotion: string;
  confidence: number;
  size?: 'sm' | 'md' | 'lg';
  showConfidence?: boolean;
}

const emotionConfig = {
  happy: {
    color: 'hsl(158 64% 52%)',
    bgColor: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
    icon: 'fas fa-smile',
    label: 'Happy',
  },
  neutral: {
    color: 'hsl(215 20% 65%)',
    bgColor: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300',
    icon: 'fas fa-meh',
    label: 'Neutral',
  },
  sad: {
    color: 'hsl(221 83% 53%)',
    bgColor: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
    icon: 'fas fa-frown',
    label: 'Sad',
  },
  excited: {
    color: 'hsl(38 92% 50%)',
    bgColor: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
    icon: 'fas fa-laugh-beam',
    label: 'Excited',
  },
  angry: {
    color: 'hsl(0 62% 50%)',
    bgColor: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
    icon: 'fas fa-angry',
    label: 'Angry',
  },
  surprised: {
    color: 'hsl(280 100% 70%)',
    bgColor: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
    icon: 'fas fa-surprise',
    label: 'Surprised',
  },
  disgusted: {
    color: 'hsl(120 100% 25%)',
    bgColor: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
    icon: 'fas fa-grimace',
    label: 'Disgusted',
  },
  fearful: {
    color: 'hsl(45 100% 50%)',
    bgColor: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300',
    icon: 'fas fa-meh-blank',
    label: 'Fearful',
  },
};

export function EmotionIndicator({ 
  emotion, 
  confidence, 
  size = 'md', 
  showConfidence = true 
}: EmotionIndicatorProps) {
  const config = emotionConfig[emotion as keyof typeof emotionConfig] || emotionConfig.neutral;
  
  const confidencePercentage = Math.round(confidence * 100);
  
  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'text-secondary';
    if (confidence >= 0.6) return 'text-accent';
    return 'text-muted-foreground';
  };

  const sizeConfig = {
    sm: {
      dot: 'w-2 h-2',
      text: 'text-xs',
      icon: 'text-xs',
      badge: 'text-xs px-1.5 py-0.5',
    },
    md: {
      dot: 'w-3 h-3',
      text: 'text-sm',
      icon: 'text-sm',
      badge: 'text-sm px-2 py-1',
    },
    lg: {
      dot: 'w-4 h-4',
      text: 'text-base',
      icon: 'text-base',
      badge: 'text-base px-3 py-1.5',
    },
  };

  const sizes = sizeConfig[size];

  const EmotionDot = () => (
    <div
      className={`emotion-indicator ${sizes.dot} rounded-full flex-shrink-0`}
      style={{ backgroundColor: config.color }}
      data-testid="emotion-indicator-dot"
    />
  );

  const EmotionContent = () => (
    <div className="flex items-center space-x-2">
      <EmotionDot />
      <span className={`${sizes.text} text-muted-foreground capitalize`}>
        {config.label}
      </span>
      {showConfidence && (
        <span className={`${sizes.text} ${getConfidenceColor(confidence)}`}>
          {confidencePercentage}%
        </span>
      )}
    </div>
  );

  if (showConfidence && confidence > 0) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="cursor-help" data-testid={`emotion-indicator-${emotion}`}>
            <EmotionContent />
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <i className={`${config.icon} ${sizes.icon}`}></i>
              <span className="font-medium">{config.label} Emotion</span>
            </div>
            <div className="text-xs">
              Confidence: {confidencePercentage}%
            </div>
            {confidence < 0.5 && (
              <div className="text-xs text-yellow-400">
                Low confidence - manual review recommended
              </div>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div data-testid={`emotion-indicator-${emotion}`}>
      <EmotionContent />
    </div>
  );
}

// Alternative compact badge version
export function EmotionBadge({ emotion, confidence }: { emotion: string; confidence: number }) {
  const config = emotionConfig[emotion as keyof typeof emotionConfig] || emotionConfig.neutral;
  const confidencePercentage = Math.round(confidence * 100);

  return (
    <Badge 
      variant="outline" 
      className={`${config.bgColor} border-0 text-xs flex items-center space-x-1`}
      data-testid={`emotion-badge-${emotion}`}
    >
      <div
        className="w-2 h-2 rounded-full"
        style={{ backgroundColor: config.color }}
      />
      <span className="capitalize">{config.label}</span>
      <span className="opacity-75">{confidencePercentage}%</span>
    </Badge>
  );
}
