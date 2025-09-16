import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CardSkeleton, Skeleton } from "@/components/ui/skeleton";
import { Sidebar } from "@/components/layout/sidebar/navigation";
import { TopBar } from "@/components/layout/topbar/header";
import { useFirebaseAuth } from "@/hooks/auth/use-firebase-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { trackEvent } from "@/lib/analytics";
import type { Project } from "@shared/schema";

// API response types
type ProjectsResponse = {
  projects: Project[];
};

export default function ProjectsManagement() {
  const { user } = useFirebaseAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");

  const { data: projectsResponse, isLoading } = useQuery<ProjectsResponse>({
    queryKey: ['/api/projects'],
    enabled: !!user,
  });

  const deleteProjectMutation = useMutation({
    mutationFn: async (projectId: string) => {
      await apiRequest("DELETE", `/api/projects/${projectId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      toast({
        title: "Project Deleted",
        description: "The project has been successfully deleted.",
      });
      trackEvent('project_deleted', 'management');
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const filteredProjects = projectsResponse?.projects?.filter((project: Project) =>
    project.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    project.sourceLanguage.toLowerCase().includes(searchQuery.toLowerCase()) ||
    project.targetLanguage.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      draft: { variant: "secondary" as const, icon: "fas fa-edit", color: "text-muted-foreground" },
      processing: { variant: "outline" as const, icon: "fas fa-spinner fa-spin", color: "text-accent" },
      completed: { variant: "default" as const, icon: "fas fa-check-circle", color: "text-secondary" },
      error: { variant: "destructive" as const, icon: "fas fa-exclamation-triangle", color: "text-destructive" },
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.draft;

    return (
      <Badge variant={config.variant} className="flex items-center space-x-1">
        <i className={`${config.icon} ${config.color} text-xs`}></i>
        <span className="capitalize">{status}</span>
      </Badge>
    );
  };

  const formatDate = (dateString: string | Date) => {
    const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return 'Unknown';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <Card className="w-full max-w-md mx-4">
          <CardHeader>
            <CardTitle className="text-center">Authentication Required</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-center text-muted-foreground mb-4">
              Please sign in to view your projects
            </p>
            <Link href="/">
              <Button className="w-full">Return to Dashboard</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const topBarActions = (
    <Link href="/upload">
      <Button data-testid="button-new-project">
        <i className="fas fa-plus mr-2"></i>
        New Project
      </Button>
    </Link>
  );

  return (
    <div className="min-h-screen flex bg-background">
      <Sidebar />
      <main className="flex-1 flex flex-col overflow-hidden">
        <TopBar title="Projects" subtitle="Manage your dubbing projects" actions={topBarActions} />
        
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Search and Filters */}
            <Card data-testid="card-search-filters">
              <CardContent className="pt-6">
                <div className="flex items-center space-x-4">
                  <div className="flex-1">
                    <Input
                      placeholder="Search projects by title, language..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="max-w-md"
                      data-testid="input-search"
                    />
                  </div>
                  <Button variant="outline" size="sm" data-testid="button-filter">
                    <i className="fas fa-filter mr-2"></i>
                    Filter
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Projects Grid */}
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[...Array(6)].map((_, i) => (
                  <Card key={i} className="transition-shadow">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0 space-y-2">
                          <Skeleton variant="shimmer" className="h-5 w-3/4" />
                          <Skeleton variant="shimmer" className="h-3 w-1/2" />
                        </div>
                        <Skeleton variant="shimmer" className="h-6 w-16 rounded-full" />
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Skeleton variant="shimmer" className="h-3 w-full" />
                        <Skeleton variant="shimmer" className="h-3 w-5/6" />
                        <Skeleton variant="shimmer" className="h-3 w-2/3" />
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <Skeleton variant="shimmer" className="h-3 w-12" />
                          <Skeleton variant="shimmer" className="h-4 w-16" />
                        </div>
                        <div className="space-y-1">
                          <Skeleton variant="shimmer" className="h-3 w-12" />
                          <Skeleton variant="shimmer" className="h-4 w-14" />
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between pt-2">
                        <Skeleton variant="shimmer" className="h-8 w-20" />
                        <Skeleton variant="shimmer" className="h-8 w-8" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : filteredProjects.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProjects.map((project: Project) => (
                  <Card key={project.id} className="hover:shadow-lg transition-shadow" data-testid={`card-project-${project.id}`}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-lg truncate" data-testid={`text-project-title-${project.id}`}>
                            {project.title}
                          </CardTitle>
                          <p className="text-sm text-muted-foreground truncate">
                            {project.sourceLanguage} → {project.targetLanguage}
                          </p>
                        </div>
                        {getStatusBadge(project.status || 'draft')}
                      </div>
                    </CardHeader>
                    
                    <CardContent className="space-y-4">
                      {project.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {project.description}
                        </p>
                      )}

                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-muted-foreground">Created:</span>
                          <p className="font-medium">{formatDate(project.createdAt!)}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Duration:</span>
                          <p className="font-medium">{formatDuration(project.duration || 0)}</p>
                        </div>
                      </div>

                      {project.status === 'processing' && (
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Progress:</span>
                            <span>{project.processingProgress || 0}%</span>
                          </div>
                          <div className="w-full bg-muted rounded-full h-2">
                            <div 
                              className="bg-primary h-2 rounded-full transition-all duration-300"
                              style={{ width: `${project.processingProgress || 0}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2">
                        <div className="flex space-x-2">
                          <Link href={`/editor/${project.id}`}>
                            <Button 
                              size="sm" 
                              variant={project.status === 'completed' ? 'default' : 'outline'}
                              data-testid={`button-edit-${project.id}`}
                            >
                              <i className="fas fa-edit mr-2"></i>
                              {project.status === 'completed' ? 'Edit' : 'Continue'}
                            </Button>
                          </Link>
                        </div>
                        
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteProjectMutation.mutate(project.id)}
                          disabled={deleteProjectMutation.isPending}
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          data-testid={`button-delete-${project.id}`}
                        >
                          <i className="fas fa-trash text-sm"></i>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="py-12">
                  <div className="text-center space-y-4">
                    <i className="fas fa-folder-open text-4xl text-muted-foreground"></i>
                    <div>
                      <h3 className="text-lg font-semibold text-foreground">
                        {searchQuery ? 'No projects found' : 'No projects yet'}
                      </h3>
                      <p className="text-muted-foreground">
                        {searchQuery 
                          ? `No projects match "${searchQuery}". Try adjusting your search.`
                          : 'Create your first video dubbing project to get started.'
                        }
                      </p>
                    </div>
                    {!searchQuery && (
                      <Link href="/upload">
                        <Button data-testid="button-create-first">
                          <i className="fas fa-plus mr-2"></i>
                          Create Your First Project
                        </Button>
                      </Link>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
