import { useEffect } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeProvider } from "@/components/theme-provider";
import { AppSidebar } from "@/components/app-sidebar";
import { initGA } from "./lib/analytics";
import { useAnalytics } from "./hooks/use-analytics";
import { FirebaseAuthProvider } from "./hooks/auth/use-firebase-auth";
import ErrorBoundary from "@/components/error-boundary";

// Pages
import Dashboard from "@/pages/dashboard";
import VideoWorkspace from "@/pages/video/editor/workspace";
import VideoUpload from "@/pages/video/upload/interface";
import ProjectsManagement from "@/pages/projects/management";
import VoiceLibrary from "@/pages/voice/library/selection";
import SubscriptionPlans from "@/pages/subscription/plans";
import ErrorBoundaryTestPage from "@/pages/error-boundary-test";
import NotFound from "@/pages/not-found";

function Router() {
  useAnalytics();
  
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/projects" component={ProjectsManagement} />
      <Route path="/projects/:id" component={VideoWorkspace} />
      <Route path="/upload" component={VideoUpload} />
      <Route path="/editor/:id" component={VideoWorkspace} />
      <Route path="/voices" component={VoiceLibrary} />
      <Route path="/voices/:id" component={VoiceDetails} />
      <Route path="/subscription" component={SubscriptionPlans} />
      <Route path="/test-error-boundary" component={ErrorBoundaryTestPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

// Placeholder for VoiceDetails component
const VoiceDetails = () => <div>Voice Details</div>;

function App() {
  useEffect(() => {
    if (!import.meta.env.VITE_GA_MEASUREMENT_ID) {
      console.warn('Missing required Google Analytics key: VITE_GA_MEASUREMENT_ID');
    } else {
      initGA();
    }
  }, []);

  const sidebarStyle = {
    "--sidebar-width": "280px",
    "--sidebar-width-icon": "4rem",
  };

  return (
    <ErrorBoundary 
      level="critical" 
      onError={(error, errorInfo, errorId) => {
        // Log critical errors to external services
        console.error('[Critical Error]', { error, errorInfo, errorId });
      }}
    >
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <ThemeProvider defaultTheme="system" storageKey="voice-craft-theme">
            <FirebaseAuthProvider>
              <ErrorBoundary 
                level="page" 
                onError={(error, errorInfo, errorId) => {
                  // Log page-level errors
                  console.error('[Page Error]', { error, errorInfo, errorId });
                }}
              >
                <SidebarProvider style={sidebarStyle as React.CSSProperties}>
                  <div className="flex h-screen w-full">
                    <ErrorBoundary level="component">
                      <AppSidebar />
                    </ErrorBoundary>
                    <div className="flex flex-col flex-1">
                      <header className="flex items-center justify-between p-3 border-b bg-background">
                        <div className="flex items-center gap-3">
                          <SidebarTrigger data-testid="button-sidebar-toggle" />
                          <h1 className="text-lg font-semibold">VoiceCraft AI</h1>
                        </div>
                        <div className="flex items-center gap-3">
                          {/* Credits display and user menu will go here */}
                          <div className="text-sm text-muted-foreground">Credits: --</div>
                        </div>
                      </header>
                      <main className="flex-1 overflow-hidden">
                        <ErrorBoundary level="page">
                          <Router />
                        </ErrorBoundary>
                      </main>
                    </div>
                  </div>
                  <Toaster />
                </SidebarProvider>
              </ErrorBoundary>
            </FirebaseAuthProvider>
          </ThemeProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
