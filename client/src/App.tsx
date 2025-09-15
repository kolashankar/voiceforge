import { useEffect } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { initGA } from "./lib/analytics";
import { useAnalytics } from "./hooks/use-analytics";
import { FirebaseAuthProvider } from "./hooks/auth/use-firebase-auth";

// Pages
import Dashboard from "@/pages/dashboard";
import VideoWorkspace from "@/pages/video/editor/workspace";
import VideoUpload from "@/pages/video/upload/interface";
import ProjectsManagement from "@/pages/projects/management";
import VoiceLibrary from "@/pages/voice/library/selection";
import SubscriptionPlans from "@/pages/subscription/plans";
import NotFound from "@/pages/not-found";

function Router() {
  useAnalytics();
  
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/projects" component={ProjectsManagement} />
      <Route path="/upload" component={VideoUpload} />
      <Route path="/editor/:id" component={VideoWorkspace} />
      <Route path="/voices" component={VoiceLibrary} />
      <Route path="/subscription" component={SubscriptionPlans} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  useEffect(() => {
    if (!import.meta.env.VITE_GA_MEASUREMENT_ID) {
      console.warn('Missing required Google Analytics key: VITE_GA_MEASUREMENT_ID');
    } else {
      initGA();
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <FirebaseAuthProvider>
          <Toaster />
          <Router />
        </FirebaseAuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
