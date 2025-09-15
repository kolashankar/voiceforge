import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Sidebar } from "@/components/layout/sidebar/navigation";
import { TopBar } from "@/components/layout/topbar/header";
import { VideoPreview } from "@/components/video/player/preview";
import { WaveformVisualization } from "@/components/video/timeline/waveform";
import { CaptionSegmentEditor } from "@/components/captions/editor/segment";
import { ProcessingStatusMonitor } from "@/components/processing/status/monitor";
import { Button } from "@/components/ui/button";
import { useFirebaseAuth } from "@/hooks/auth/use-firebase-auth";
import { useRealtimeUpdates } from "@/hooks/websocket/use-realtime-updates";

export default function VideoWorkspace() {
  const params = useParams();
  const projectId = params.id;
  const { user } = useFirebaseAuth();

  // Connect to WebSocket for real-time updates
  useRealtimeUpdates(projectId);

  const { data: project, isLoading } = useQuery({
    queryKey: ['/api/projects', projectId],
    enabled: !!user && !!projectId,
  });

  const { data: segments } = useQuery({
    queryKey: ['/api/projects', projectId, 'captions'],
    enabled: !!user && !!projectId,
  });

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground mb-2">Project Not Found</h1>
          <p className="text-muted-foreground">The requested project could not be found.</p>
        </div>
      </div>
    );
  }

  const topBarActions = (
    <>
      <Button variant="outline" size="sm" data-testid="button-save-draft">
        <i className="fas fa-save mr-2"></i>Save Draft
      </Button>
      <Button size="sm" data-testid="button-export-video">
        <i className="fas fa-download mr-2"></i>Export Video
      </Button>
    </>
  );

  return (
    <div className="min-h-screen flex bg-background">
      <Sidebar />
      <main className="flex-1 flex flex-col overflow-hidden">
        <TopBar 
          title={project.project.title}
          subtitle={`${project.project.sourceLanguage} → ${project.project.targetLanguage}`}
          actions={topBarActions}
        />
        
        <div className="flex-1 flex overflow-hidden">
          {/* Left Panel - Video Preview & Controls */}
          <div className="w-1/2 flex flex-col border-r border-border">
            <VideoPreview 
              videoUrl={project.project.videoUrl}
              currentTime={0}
              duration={project.project.duration}
            />
            
            <WaveformVisualization 
              projectId={projectId!}
              segments={segments?.segments || []}
            />
          </div>

          {/* Right Panel - Caption Editor & Voice Selection */}
          <div className="w-1/2 flex flex-col">
            <div className="flex-1 p-6 overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold text-foreground">Caption Editor</h3>
                  <div className="flex items-center space-x-2">
                    <Button variant="outline" size="sm" data-testid="button-auto-sync">
                      <i className="fas fa-magic mr-1"></i>Auto-sync
                    </Button>
                    <Button size="sm" data-testid="button-translate-all">
                      <i className="fas fa-language mr-1"></i>Translate All
                    </Button>
                  </div>
                </div>

                {segments?.segments?.map((segment: any) => (
                  <CaptionSegmentEditor
                    key={segment.id}
                    segment={segment}
                    projectId={projectId!}
                  />
                ))}

                {(!segments?.segments || segments.segments.length === 0) && (
                  <div className="text-center py-12">
                    <i className="fas fa-closed-captioning text-4xl text-muted-foreground mb-4"></i>
                    <p className="text-muted-foreground mb-4">No captions generated yet</p>
                    <p className="text-sm text-muted-foreground">
                      Upload a video to automatically generate captions
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Processing Status Panel */}
            <ProcessingStatusMonitor 
              projectId={projectId!}
              status={project.project.status}
              progress={project.project.processingProgress || 0}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
