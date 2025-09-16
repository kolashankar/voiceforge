import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Sidebar } from "@/components/layout/sidebar/navigation";
import { TopBar } from "@/components/layout/topbar/header";
import { VideoPreview } from "@/components/video/player/preview";
import { WaveformVisualization } from "@/components/video/timeline/waveform";
import { CaptionSegmentEditor } from "@/components/captions/editor/segment";
import { ProcessingStatusMonitor } from "@/components/processing/status/monitor";
import { Button } from "@/components/ui/button";
import { VideoSkeleton, Skeleton, TextSkeleton } from "@/components/ui/skeleton";
import { useFirebaseAuth } from "@/hooks/auth/use-firebase-auth";
import { useRealtimeUpdates } from "@/hooks/websocket/use-realtime-updates";
import type { Project, CaptionSegment } from "@shared/schema";

// API response types
type ProjectResponse = {
  project: Project;
};

type CaptionSegmentsResponse = {
  segments: CaptionSegment[];
};

export default function VideoWorkspace() {
  const params = useParams();
  const projectId = params.id;
  const { user } = useFirebaseAuth();

  // Connect to WebSocket for real-time updates
  useRealtimeUpdates(projectId);

  const { data: projectResponse, isLoading } = useQuery<ProjectResponse>({
    queryKey: ['/api/projects', projectId],
    enabled: !!user && !!projectId,
  });

  const { data: segmentsResponse, isLoading: segmentsLoading } = useQuery<CaptionSegmentsResponse>({
    queryKey: ['/api/projects', projectId, 'captions'],
    enabled: !!user && !!projectId,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex bg-background">
        <Sidebar />
        <main className="flex-1 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between p-6 border-b border-border">
            <div className="flex items-center space-x-4">
              <Skeleton variant="shimmer" className="h-6 w-48" />
              <Skeleton variant="shimmer" className="h-4 w-32" />
            </div>
            <div className="flex space-x-2">
              <Skeleton variant="shimmer" className="h-8 w-24" />
              <Skeleton variant="shimmer" className="h-8 w-28" />
            </div>
          </div>
          
          <div className="flex-1 flex overflow-hidden">
            {/* Left Panel Skeleton */}
            <div className="w-1/2 flex flex-col border-r border-border p-6">
              <VideoSkeleton />
            </div>

            {/* Right Panel Skeleton */}
            <div className="w-1/2 flex flex-col">
              <div className="flex-1 p-6 overflow-y-auto">
                <div className="space-y-4">
                  <div className="flex items-center justify-between mb-6">
                    <Skeleton variant="shimmer" className="h-6 w-32" />
                    <div className="flex items-center space-x-2">
                      <Skeleton variant="shimmer" className="h-8 w-24" />
                      <Skeleton variant="shimmer" className="h-8 w-28" />
                    </div>
                  </div>

                  {/* Caption Segments Skeleton */}
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="border border-border rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <Skeleton variant="shimmer" className="h-4 w-24" />
                        <Skeleton variant="shimmer" className="h-6 w-16" />
                      </div>
                      <TextSkeleton lines={2} variant="shimmer" />
                      <div className="flex space-x-2">
                        <Skeleton variant="shimmer" className="h-8 w-20" />
                        <Skeleton variant="shimmer" className="h-8 w-16" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Processing Status Skeleton */}
              <div className="border-t border-border p-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Skeleton variant="shimmer" className="h-4 w-24" />
                    <Skeleton variant="shimmer" className="h-4 w-12" />
                  </div>
                  <Skeleton variant="shimmer" className="h-2 w-full" />
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!projectResponse?.project) {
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
          title={projectResponse.project.title}
          subtitle={`${projectResponse.project.sourceLanguage} → ${projectResponse.project.targetLanguage}`}
          actions={topBarActions}
        />
        
        <div className="flex-1 flex overflow-hidden">
          {/* Left Panel - Video Preview & Controls */}
          <div className="w-1/2 flex flex-col border-r border-border">
            <VideoPreview 
              videoUrl={projectResponse.project.videoUrl || undefined}
              currentTime={0}
              duration={projectResponse.project.duration || undefined}
            />
            
            <WaveformVisualization 
              projectId={projectId!}
              segments={segmentsResponse?.segments || []}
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

                {segmentsLoading ? (
                  <div className="space-y-4">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="border border-border rounded-lg p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <Skeleton variant="shimmer" className="h-4 w-24" />
                          <Skeleton variant="shimmer" className="h-6 w-16 rounded-full" />
                        </div>
                        <TextSkeleton lines={2} variant="shimmer" />
                        <div className="flex space-x-2">
                          <Skeleton variant="shimmer" className="h-8 w-20" />
                          <Skeleton variant="shimmer" className="h-8 w-16" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : segmentsResponse?.segments && segmentsResponse.segments.length > 0 ? (
                  segmentsResponse.segments.map((segment: CaptionSegment) => (
                    <CaptionSegmentEditor
                      key={segment.id}
                      segment={segment}
                      projectId={projectId!}
                    />
                  ))
                ) : (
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
              status={projectResponse?.project?.status || 'draft'}
              progress={projectResponse?.project?.processingProgress || 0}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
