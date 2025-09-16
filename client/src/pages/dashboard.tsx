import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useFirebaseAuth } from "@/hooks/auth/use-firebase-auth";
import { useQuery } from "@tanstack/react-query";
import {
  DashboardStatsSkeleton,
  DashboardActionsSkeleton,
  DashboardProjectsSkeleton,
  Skeleton
} from "@/components/ui/skeleton";
import type { Project } from "@shared/schema";

export default function Dashboard() {
  const { user, loading } = useFirebaseAuth();

  const { data: projectsData, isLoading: projectsLoading } = useQuery<{ projects: Project[] }>({
    queryKey: ['/api/projects'],
    enabled: !!user,
  });

  const projects = projectsData?.projects || [];

  if (loading) {
    return (
      <div className="h-full flex flex-col bg-background">
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-6">
            <DashboardStatsSkeleton />
            <DashboardActionsSkeleton />
            <DashboardProjectsSkeleton />
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <Card className="w-full max-w-md mx-4">
          <CardHeader>
            <CardTitle className="text-center">Welcome to VoiceCraft AI</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-center text-muted-foreground">
              Sign in to start creating professional video dubs with emotion-preserving AI
            </p>
            <Button className="w-full" data-testid="button-signin">
              <i className="fab fa-google mr-2"></i>
              Sign in with Google
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-background">
      <div className="flex-1 p-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Quick Stats */}
            {!user || projectsLoading ? (
              <DashboardStatsSkeleton />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Card data-testid="card-stats-projects">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Total Projects
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-foreground" data-testid="text-project-count">
                      {projects.length}
                    </div>
                  </CardContent>
                </Card>

                <Card data-testid="card-stats-credits">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Credits Remaining
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-secondary" data-testid="text-credits">
                      {user.credits || 0}
                    </div>
                  </CardContent>
                </Card>

                <Card data-testid="card-stats-plan">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Current Plan
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-accent capitalize" data-testid="text-plan">
                      {user.subscriptionPlan || 'Free'}
                    </div>
                  </CardContent>
                </Card>

                <Card data-testid="card-stats-status">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Account Status
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center space-x-2">
                      <div className="w-2 h-2 rounded-full bg-secondary"></div>
                      <span className="text-sm font-medium text-foreground capitalize">
                        {user.subscriptionStatus || 'Active'}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card data-testid="card-action-upload">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <i className="fas fa-cloud-upload-alt text-primary"></i>
                    <span>Upload Video</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Start a new dubbing project by uploading your video file
                  </p>
                  <Link href="/upload">
                    <Button className="w-full" data-testid="button-upload">
                      <i className="fas fa-upload mr-2"></i>
                      Upload New Video
                    </Button>
                  </Link>
                </CardContent>
              </Card>

              <Card data-testid="card-action-projects">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <i className="fas fa-folder-open text-accent"></i>
                    <span>Manage Projects</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    View and manage your existing dubbing projects
                  </p>
                  <Link href="/projects">
                    <Button variant="outline" className="w-full" data-testid="button-projects">
                      <i className="fas fa-folder-open mr-2"></i>
                      View All Projects
                    </Button>
                  </Link>
                </CardContent>
              </Card>

              <Card data-testid="card-action-voices">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <i className="fas fa-microphone text-secondary"></i>
                    <span>Voice Library</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Explore our collection of professional AI voices
                  </p>
                  <Link href="/voices">
                    <Button variant="outline" className="w-full" data-testid="button-voices">
                      <i className="fas fa-microphone mr-2"></i>
                      Browse Voices
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </div>

            {/* Recent Projects */}
            <Card data-testid="card-recent-projects">
              <CardHeader>
                <CardTitle>Recent Projects</CardTitle>
              </CardHeader>
              <CardContent>
                {projectsLoading ? (
                  <div className="space-y-4">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="flex items-center justify-between p-4 bg-muted rounded-lg">
                        <div className="flex items-center space-x-4">
                          <Skeleton variant="shimmer" className="w-12 h-12 rounded-lg" />
                          <div className="space-y-2">
                            <Skeleton variant="shimmer" className="h-4 w-32" />
                            <Skeleton variant="shimmer" className="h-3 w-24" />
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          <Skeleton variant="shimmer" className="h-6 w-20" />
                          <Skeleton variant="shimmer" className="h-8 w-16" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : projects.length > 0 ? (
                  <div className="space-y-4">
                    {projects.slice(0, 5).map((project) => (
                      <div key={project.id} className="flex items-center justify-between p-4 bg-muted rounded-lg" data-testid={`row-project-${project.id}`}>
                        <div className="flex items-center space-x-4">
                          <div className="w-12 h-12 bg-primary/20 rounded-lg flex items-center justify-center">
                            <i className="fas fa-video text-primary"></i>
                          </div>
                          <div>
                            <h3 className="font-medium text-foreground" data-testid={`text-project-title-${project.id}`}>
                              {project.title}
                            </h3>
                            <p className="text-sm text-muted-foreground">
                              {project.sourceLanguage} → {project.targetLanguage}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${
                            project.status === 'completed' ? 'bg-secondary/10 text-secondary' :
                            project.status === 'processing' ? 'bg-accent/10 text-accent' :
                            'bg-muted-foreground/10 text-muted-foreground'
                          }`} data-testid={`status-project-${project.id}`}>
                            <i className="fas fa-circle mr-1 text-[6px]"></i>
                            {project.status}
                          </span>
                          <Link href={`/editor/${project.id}`}>
                            <Button size="sm" variant="outline" data-testid={`button-edit-${project.id}`}>
                              <i className="fas fa-edit mr-2"></i>
                              Edit
                            </Button>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <i className="fas fa-folder-open text-4xl text-muted-foreground mb-4"></i>
                    <p className="text-muted-foreground mb-4">No projects yet</p>
                    <Link href="/upload">
                      <Button data-testid="button-create-first-project">
                        Create Your First Project
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
      </div>
    </div>
  );
}
