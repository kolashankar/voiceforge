import { Component, ErrorInfo, ReactNode, ComponentType } from 'react';
import { AlertTriangle, RefreshCw, Bug, Home, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { useToast } from '@/hooks/use-toast';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorId: string | null;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ComponentType<ErrorFallbackProps>;
  onError?: (error: Error, errorInfo: ErrorInfo, errorId: string) => void;
  level?: 'page' | 'component' | 'critical';
  resetOnPropsChange?: boolean;
}

interface ErrorFallbackProps {
  error: Error;
  errorInfo: ErrorInfo | null;
  errorId: string;
  resetError: () => void;
  level: 'page' | 'component' | 'critical';
}

// Generate unique error ID for tracking
const generateErrorId = (): string => {
  return `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

// Log error to console and external services
const logError = (error: Error, errorInfo: ErrorInfo | null, errorId: string, level: string) => {
  console.error(`[ErrorBoundary:${level}] ${errorId}:`, error);
  if (errorInfo) {
    console.error('Error Info:', errorInfo);
  }
  
  // In production, send to external error tracking service
  if (import.meta.env.PROD) {
    // Send to external error tracking (e.g., Sentry, LogRocket)
    // window.gtag?.('event', 'exception', {
    //   description: error.message,
    //   fatal: level === 'critical',
    //   error_id: errorId
    // });
  }
};

// Default error fallback component
const DefaultErrorFallback: React.FC<ErrorFallbackProps> = ({ 
  error, 
  errorInfo, 
  errorId, 
  resetError, 
  level 
}) => {
  const [showDetails, setShowDetails] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const isPageLevel = level === 'page';
  const isCritical = level === 'critical';
  
  const handleRefresh = () => {
    if (isPageLevel) {
      window.location.reload();
    } else {
      resetError();
    }
  };
  
  const handleGoHome = () => {
    setLocation('/');
  };
  
  const handleCopyErrorId = async () => {
    try {
      await navigator.clipboard.writeText(errorId);
      toast({
        title: "Error ID Copied",
        description: "Error ID has been copied to clipboard for support reference.",
        duration: 3000,
      });
    } catch (err) {
      // Fallback for browsers that don't support clipboard API
      const textArea = document.createElement('textarea');
      textArea.value = errorId;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      
      toast({
        title: "Error ID Copied",
        description: "Error ID has been copied to clipboard for support reference.",
        duration: 3000,
      });
    }
  };

  return (
    <div className={`flex items-center justify-center ${isPageLevel ? 'min-h-screen' : 'min-h-96'} p-4`}>
      <Card className="w-full max-w-2xl">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center mb-4">
            <div className={`p-3 rounded-full ${isCritical ? 'bg-destructive/10' : 'bg-orange-100 dark:bg-orange-900/20'}`}>
              <AlertTriangle className={`h-8 w-8 ${isCritical ? 'text-destructive' : 'text-orange-500'}`} />
            </div>
          </div>
          <CardTitle className="text-xl mb-2">
            {isCritical ? 'Critical Error' : 'Something went wrong'}
          </CardTitle>
          <CardDescription className="text-base">
            {isCritical 
              ? 'A critical error occurred that requires immediate attention.'
              : 'We encountered an unexpected error. Our team has been notified.'
            }
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-4">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Badge variant="secondary" className="font-mono text-xs">
              ID: {errorId}
            </Badge>
            <Badge variant={isCritical ? 'destructive' : 'outline'}>
              {level.toUpperCase()}
            </Badge>
          </div>
          
          <Alert className={isCritical ? 'border-destructive' : 'border-orange-200 dark:border-orange-800'}>
            <Bug className="h-4 w-4" />
            <AlertDescription className="font-medium">
              {error.message}
            </AlertDescription>
          </Alert>
          
          {/* Error Details Collapsible */}
          <Collapsible open={showDetails} onOpenChange={setShowDetails}>
            <CollapsibleTrigger asChild>
              <Button 
                variant="ghost" 
                className="w-full justify-between p-2"
                data-testid="button-error-details"
              >
                <span className="text-sm font-medium">Technical Details</span>
                <ChevronRight className={`h-4 w-4 transition-transform ${showDetails ? 'rotate-90' : ''}`} />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2">
              <div className="bg-muted p-4 rounded-lg">
                <div className="mb-3">
                  <h4 className="font-medium text-sm mb-2">Error Stack:</h4>
                  <pre className="text-xs overflow-auto bg-card p-2 rounded border">
                    {error.stack}
                  </pre>
                </div>
                {errorInfo?.componentStack && (
                  <div>
                    <h4 className="font-medium text-sm mb-2">Component Stack:</h4>
                    <pre className="text-xs overflow-auto bg-card p-2 rounded border">
                      {errorInfo.componentStack}
                    </pre>
                  </div>
                )}
              </div>
            </CollapsibleContent>
          </Collapsible>
          
          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-2 pt-4">
            <Button 
              onClick={handleRefresh} 
              className="flex items-center gap-2"
              data-testid="button-retry"
            >
              <RefreshCw className="h-4 w-4" />
              {isPageLevel ? 'Refresh Page' : 'Try Again'}
            </Button>
            
            {isPageLevel && (
              <Button 
                variant="outline" 
                onClick={handleGoHome}
                className="flex items-center gap-2"
                data-testid="button-home"
              >
                <Home className="h-4 w-4" />
                Go Home
              </Button>
            )}
            
            <Button 
              variant="outline" 
              onClick={handleCopyErrorId}
              className="flex items-center gap-2"
              data-testid="button-copy-id"
            >
              Copy Error ID
            </Button>
          </div>
          
          <p className="text-xs text-muted-foreground text-center pt-2">
            Use the Copy Error ID button to get the reference for support
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  private resetTimeoutId: number | null = null;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    const errorId = generateErrorId();
    return {
      hasError: true,
      error,
      errorId,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const errorId = this.state.errorId || generateErrorId();
    
    this.setState({
      error,
      errorInfo,
      errorId,
    });

    // Log the error
    logError(error, errorInfo, errorId, this.props.level || 'component');
    
    // Call custom error handler if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo, errorId);
    }
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    // Reset error boundary when specified props change
    if (this.props.resetOnPropsChange && this.state.hasError) {
      // Check if any prop changed that should trigger a reset
      const propsChanged = Object.keys(this.props).some(
        key => this.props[key as keyof ErrorBoundaryProps] !== prevProps[key as keyof ErrorBoundaryProps]
      );
      
      if (propsChanged) {
        this.resetError();
      }
    }
  }

  resetError = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null,
    });
  };

  render() {
    if (this.state.hasError && this.state.error) {
      const FallbackComponent = this.props.fallback || DefaultErrorFallback;
      
      return (
        <FallbackComponent
          error={this.state.error}
          errorInfo={this.state.errorInfo}
          errorId={this.state.errorId!}
          resetError={this.resetError}
          level={this.props.level || 'component'}
        />
      );
    }

    return this.props.children;
  }
}

// Higher-order component for easy wrapping
export const withErrorBoundary = <P extends object>(
  Component: React.ComponentType<P>,
  errorBoundaryProps?: Omit<ErrorBoundaryProps, 'children'>
) => {
  const WrappedComponent = (props: P) => (
    <ErrorBoundary {...errorBoundaryProps}>
      <Component {...props} />
    </ErrorBoundary>
  );
  
  WrappedComponent.displayName = `withErrorBoundary(${Component.displayName || Component.name})`;
  
  return WrappedComponent;
};

// Hook for manually triggering error boundary
export const useErrorHandler = () => {
  return (error: Error) => {
    throw error;
  };
};

export default ErrorBoundary;