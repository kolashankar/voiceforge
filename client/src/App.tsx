import { useEffect, useState } from "react";
import { Switch, Route, useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeProvider } from "@/components/theme-provider";
import { LanguageProvider } from "@/components/i18n/language-provider";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { AppSidebar } from "@/components/app-sidebar";
import { initGA } from "./lib/analytics";
import { useAnalytics } from "./hooks/use-analytics";
import { FirebaseAuthProvider } from "./hooks/auth/use-firebase-auth";
import ErrorBoundary from "@/components/error-boundary";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Import i18n configuration
import "./lib/i18n";

// Pages
import Dashboard from "@/pages/dashboard";
import VideoWorkspace from "@/pages/video/editor/workspace";
import VideoUpload from "@/pages/video/upload/interface";
import ProjectsManagement from "@/pages/projects/management";
import VoiceLibrary from "@/pages/voice/library/selection";
import SubscriptionPlans from "@/pages/subscription/plans";
import ErrorBoundaryTestPage from "@/pages/error-boundary-test";
import NotFound from "@/pages/not-found";

// Skip navigation component
function SkipNavigation() {
  const { t } = useTranslation();
  
  return (
    <div className="sr-only focus-within:not-sr-only">
      <Button
        variant="outline"
        className="fixed top-4 left-4 z-[100] bg-background border-2 border-primary"
        onClick={() => {
          const main = document.getElementById('main-content');
          main?.focus();
        }}
        data-testid="button-skip-to-content"
      >
        {t('navigation.skipToContent')}
      </Button>
      <Button
        variant="outline"
        className="fixed top-4 left-36 z-[100] bg-background border-2 border-primary"
        onClick={() => {
          const nav = document.getElementById('main-navigation');
          nav?.focus();
        }}
        data-testid="button-skip-to-navigation"
      >
        {t('navigation.skipToNavigation')}
      </Button>
    </div>
  );
}

// Page title management
function usePageTitle() {
  const [location] = useLocation();
  
  useEffect(() => {
    const pageTitles: Record<string, string> = {
      '/': 'Dashboard - VoiceCraft AI',
      '/projects': 'Projects - VoiceCraft AI',
      '/upload': 'Upload Video - VoiceCraft AI',
      '/voices': 'Voice Library - VoiceCraft AI',
      '/subscription': 'Subscription Plans - VoiceCraft AI',
      '/test-error-boundary': 'Error Boundary Test - VoiceCraft AI'
    };
    
    const title = pageTitles[location] || 'VoiceCraft AI - AI-Powered Video Dubbing';
    document.title = title;
    
    // Update meta description based on page
    let description = 'Professional AI-powered video dubbing with emotion-preserving voice synthesis.';
    
    if (location === '/projects') {
      description = 'Manage your video dubbing projects with VoiceCraft AI. Track progress, edit captions, and generate professional voice overs.';
    } else if (location === '/voices') {
      description = 'Explore our extensive library of natural AI voices in multiple languages for your video dubbing projects.';
    } else if (location === '/subscription') {
      description = 'Choose the perfect VoiceCraft AI plan for your video dubbing needs. Professional features and competitive pricing.';
    }
    
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription) {
      metaDescription.setAttribute('content', description);
    }
  }, [location]);
}

function Router() {
  useAnalytics();
  usePageTitle();
  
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
          <LanguageProvider>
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
                  <SkipNavigation />
                  <div className="flex h-screen w-full">
                    <ErrorBoundary level="component">
                      <aside 
                        role="navigation" 
                        aria-label="Main navigation"
                        id="main-navigation"
                        tabIndex={-1}
                      >
                        <AppSidebar />
                      </aside>
                    </ErrorBoundary>
                    <div className="flex flex-col flex-1">
                      <header 
                        role="banner" 
                        className="flex items-center justify-between p-3 border-b bg-background"
                        aria-label="Application header"
                      >
                        <div className="flex items-center gap-3">
                          <SidebarTrigger 
                            data-testid="button-sidebar-toggle" 
                            aria-label="Toggle navigation sidebar"
                          />
                          <h1 className="text-lg font-semibold">VoiceCraft AI</h1>
                        </div>
                        <div className="flex items-center gap-3">
                          {/* Credits display and user menu will go here */}
                          <div 
                            className="text-sm text-muted-foreground" 
                            role="status" 
                            aria-label="Available credits"
                            data-testid="text-credits-display"
                          >
                            Credits: --
                          </div>
                          <LanguageSwitcher variant="compact" showLabel={false} />
                        </div>
                      </header>
                      <main 
                        id="main-content" 
                        className="flex-1 overflow-hidden" 
                        role="main"
                        aria-label="Main content area"
                        tabIndex={-1}
                      >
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
          </LanguageProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
