import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { signInWithGoogle } from "@/lib/firebase";
import { trackEvent } from "@/lib/analytics";

interface LoginButtonProps {
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm" | "lg";
  className?: string;
  showCard?: boolean;
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}

export function LoginButton({ 
  variant = "default", 
  size = "default", 
  className = "",
  showCard = false,
  onSuccess,
  onError 
}: LoginButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSignIn = async () => {
    try {
      setIsLoading(true);
      trackEvent('login_attempt', 'authentication', 'google');
      
      await signInWithGoogle();
      
      toast({
        title: "Signing In",
        description: "Redirecting to Google for authentication...",
      });
      
      onSuccess?.();
    } catch (error) {
      console.error('Sign in error:', error);
      
      const errorMessage = error instanceof Error ? error.message : 'Failed to sign in';
      
      toast({
        title: "Sign In Failed",
        description: errorMessage,
        variant: "destructive",
      });
      
      trackEvent('login_error', 'authentication', errorMessage);
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    } finally {
      setIsLoading(false);
    }
  };

  const ButtonComponent = (
    <Button
      variant={variant}
      size={size}
      onClick={handleSignIn}
      disabled={isLoading}
      className={`${className} flex items-center space-x-2`}
      data-testid="button-google-signin"
    >
      {isLoading ? (
        <>
          <div className="animate-spin w-4 h-4 border-2 border-current border-t-transparent rounded-full" />
          <span>Signing In...</span>
        </>
      ) : (
        <>
          <i className="fab fa-google"></i>
          <span>Sign in with Google</span>
        </>
      )}
    </Button>
  );

  if (showCard) {
    return (
      <Card className="w-full max-w-md mx-auto" data-testid="card-login">
        <CardHeader className="text-center">
          <div className="w-12 h-12 bg-gradient-to-br from-primary to-secondary rounded-lg flex items-center justify-center mx-auto mb-4">
            <i className="fas fa-microphone text-white text-lg"></i>
          </div>
          <CardTitle className="text-xl">Welcome to VoiceCraft AI</CardTitle>
          <p className="text-sm text-muted-foreground">
            Professional video dubbing with emotion-preserving AI
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-foreground">Get started with:</h3>
            <ul className="text-xs text-muted-foreground space-y-1">
              <li className="flex items-center space-x-2">
                <i className="fas fa-check text-secondary text-xs"></i>
                <span>Upload and dub videos instantly</span>
              </li>
              <li className="flex items-center space-x-2">
                <i className="fas fa-check text-secondary text-xs"></i>
                <span>AI-powered emotion preservation</span>
              </li>
              <li className="flex items-center space-x-2">
                <i className="fas fa-check text-secondary text-xs"></i>
                <span>Professional voice library</span>
              </li>
              <li className="flex items-center space-x-2">
                <i className="fas fa-check text-secondary text-xs"></i>
                <span>Real-time collaboration tools</span>
              </li>
            </ul>
          </div>
          
          {ButtonComponent}
          
          <div className="text-center">
            <p className="text-xs text-muted-foreground">
              By signing in, you agree to our{" "}
              <a href="/terms" className="text-primary hover:underline">
                Terms of Service
              </a>{" "}
              and{" "}
              <a href="/privacy" className="text-primary hover:underline">
                Privacy Policy
              </a>
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return ButtonComponent;
}

// Simplified version for quick authentication
export function QuickLoginButton() {
  return (
    <LoginButton 
      variant="default" 
      size="sm" 
      className="w-full"
      data-testid="button-quick-login"
    />
  );
}

// Header version for navigation
export function HeaderLoginButton() {
  return (
    <LoginButton 
      variant="outline" 
      size="sm"
      data-testid="button-header-login"
    />
  );
}
