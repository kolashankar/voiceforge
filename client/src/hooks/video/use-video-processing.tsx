import { useState, useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { trackEvent } from "@/lib/analytics";
import type { 
  VideoProcessingStatus, 
  ProcessingJob, 
  VideoUploadOptions,
  VideoExportOptions 
} from "@/types/video/processing";

interface UseVideoProcessingOptions {
  projectId?: string;
  onStatusChange?: (status: VideoProcessingStatus) => void;
  onProgress?: (progress: number) => void;
  onComplete?: (result: any) => void;
  onError?: (error: Error) => void;
}

export function useVideoProcessing(options: UseVideoProcessingOptions = {}) {
  const { projectId, onStatusChange, onProgress, onComplete, onError } = options;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [currentStatus, setCurrentStatus] = useState<VideoProcessingStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState<string>('');

  // Query for processing jobs
  const { data: processingJobs, isLoading: jobsLoading } = useQuery({
    queryKey: ['/api/projects', projectId, 'jobs'],
    enabled: !!projectId,
    refetchInterval: currentStatus === 'processing' ? 2000 : false,
  });

  // Upload video mutation
  const uploadVideoMutation = useMutation({
    mutationFn: async ({ file, options }: { file: File; options?: VideoUploadOptions }) => {
      if (!projectId) throw new Error('Project ID is required');

      const formData = new FormData();
      formData.append('video', file);
      
      if (options?.quality) formData.append('quality', options.quality);
      if (options?.compressionLevel) formData.append('compression', options.compressionLevel.toString());

      const response = await fetch(`/api/projects/${projectId}/upload`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.statusText}`);
      }

      return response.json();
    },
    onMutate: () => {
      setCurrentStatus('uploading');
      setProgress(0);
      setCurrentStep('Uploading video file');
      onStatusChange?.('uploading');
    },
    onSuccess: (data) => {
      toast({
        title: "Upload Successful",
        description: "Video uploaded successfully. Processing will begin shortly.",
      });
      
      setCurrentStatus('processing');
      setCurrentStep('Preparing for processing');
      onStatusChange?.('processing');
      
      trackEvent('video_upload_success', 'processing', projectId);
      
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'jobs'] });
    },
    onError: (error: Error) => {
      setCurrentStatus('error');
      setCurrentStep('Upload failed');
      onStatusChange?.('error');
      onError?.(error);
      
      toast({
        title: "Upload Failed",
        description: error.message,
        variant: "destructive",
      });
      
      trackEvent('video_upload_error', 'processing', error.message);
    },
  });

  // Start processing mutation
  const startProcessingMutation = useMutation({
    mutationFn: async (processingOptions?: { 
      sourceLanguage?: string; 
      targetLanguage?: string;
      emotionPreservation?: boolean;
      voiceCloning?: boolean;
    }) => {
      if (!projectId) throw new Error('Project ID is required');

      const response = await apiRequest("POST", `/api/projects/${projectId}/process`, {
        ...processingOptions,
      });
      return response.json();
    },
    onMutate: () => {
      setCurrentStatus('processing');
      setProgress(0);
      setCurrentStep('Initializing processing pipeline');
      onStatusChange?.('processing');
    },
    onSuccess: () => {
      toast({
        title: "Processing Started",
        description: "Your video is being processed. You'll be notified when it's complete.",
      });
      
      trackEvent('processing_started', 'processing', projectId);
    },
    onError: (error: Error) => {
      setCurrentStatus('error');
      setCurrentStep('Processing failed to start');
      onStatusChange?.('error');
      onError?.(error);
      
      toast({
        title: "Processing Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Pause processing mutation
  const pauseProcessingMutation = useMutation({
    mutationFn: async () => {
      if (!projectId) throw new Error('Project ID is required');
      
      const response = await apiRequest("POST", `/api/projects/${projectId}/pause`);
      return response.json();
    },
    onSuccess: () => {
      setCurrentStatus('paused');
      setCurrentStep('Processing paused');
      onStatusChange?.('paused');
      
      toast({
        title: "Processing Paused",
        description: "Processing has been paused successfully.",
      });
    },
  });

  // Resume processing mutation
  const resumeProcessingMutation = useMutation({
    mutationFn: async () => {
      if (!projectId) throw new Error('Project ID is required');
      
      const response = await apiRequest("POST", `/api/projects/${projectId}/resume`);
      return response.json();
    },
    onSuccess: () => {
      setCurrentStatus('processing');
      setCurrentStep('Resuming processing');
      onStatusChange?.('processing');
      
      toast({
        title: "Processing Resumed",
        description: "Processing has been resumed successfully.",
      });
    },
  });

  // Stop processing mutation
  const stopProcessingMutation = useMutation({
    mutationFn: async () => {
      if (!projectId) throw new Error('Project ID is required');
      
      const response = await apiRequest("POST", `/api/projects/${projectId}/stop`);
      return response.json();
    },
    onSuccess: () => {
      setCurrentStatus('stopped');
      setCurrentStep('Processing stopped');
      onStatusChange?.('stopped');
      
      toast({
        title: "Processing Stopped",
        description: "Processing has been stopped successfully.",
      });
    },
  });

  // Export video mutation
  const exportVideoMutation = useMutation({
    mutationFn: async (exportOptions: VideoExportOptions) => {
      if (!projectId) throw new Error('Project ID is required');
      
      const response = await apiRequest("POST", `/api/projects/${projectId}/export`, exportOptions);
      return response.json();
    },
    onMutate: () => {
      setCurrentStatus('exporting');
      setCurrentStep('Preparing video export');
      onStatusChange?.('exporting');
    },
    onSuccess: (data) => {
      setCurrentStatus('completed');
      setCurrentStep('Export completed');
      onStatusChange?.('completed');
      onComplete?.(data);
      
      toast({
        title: "Export Successful",
        description: "Your video has been exported successfully.",
      });
      
      trackEvent('video_export_success', 'processing', projectId);
    },
    onError: (error: Error) => {
      setCurrentStatus('error');
      setCurrentStep('Export failed');
      onStatusChange?.('error');
      onError?.(error);
      
      toast({
        title: "Export Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Update progress from processing jobs
  const updateProgressFromJobs = useCallback((jobs: ProcessingJob[]) => {
    if (!jobs || jobs.length === 0) return;

    const activeJob = jobs.find(job => job.status === 'processing');
    if (activeJob) {
      setProgress(activeJob.progress || 0);
      setCurrentStep(activeJob.type || 'Processing');
      onProgress?.(activeJob.progress || 0);
    }

    const completedJob = jobs.find(job => job.status === 'completed');
    if (completedJob && currentStatus !== 'completed') {
      setCurrentStatus('completed');
      setProgress(100);
      setCurrentStep('Processing completed');
      onStatusChange?.('completed');
      onComplete?.(completedJob.result);
    }

    const failedJob = jobs.find(job => job.status === 'failed');
    if (failedJob && currentStatus !== 'error') {
      setCurrentStatus('error');
      setCurrentStep('Processing failed');
      onStatusChange?.('error');
      onError?.(new Error(failedJob.errorMessage || 'Processing failed'));
    }
  }, [currentStatus, onStatusChange, onProgress, onComplete, onError]);

  // Update progress when jobs change
  React.useEffect(() => {
    if (processingJobs?.jobs) {
      updateProgressFromJobs(processingJobs.jobs);
    }
  }, [processingJobs, updateProgressFromJobs]);

  // Get current processing step details
  const getCurrentStepDetails = () => {
    const steps = [
      { id: 'upload', label: 'Upload', weight: 10 },
      { id: 'audio_extraction', label: 'Audio Extraction', weight: 15 },
      { id: 'speech_recognition', label: 'Speech Recognition', weight: 25 },
      { id: 'emotion_analysis', label: 'Emotion Analysis', weight: 20 },
      { id: 'translation', label: 'Translation', weight: 15 },
      { id: 'voice_synthesis', label: 'Voice Synthesis', weight: 10 },
      { id: 'video_rendering', label: 'Video Rendering', weight: 5 },
    ];

    let currentProgress = 0;
    for (let i = 0; i < steps.length; i++) {
      currentProgress += steps[i].weight;
      if (progress <= currentProgress) {
        return {
          current: steps[i],
          currentIndex: i,
          totalSteps: steps.length,
          stepProgress: ((progress - (currentProgress - steps[i].weight)) / steps[i].weight) * 100,
        };
      }
    }

    return {
      current: steps[steps.length - 1],
      currentIndex: steps.length - 1,
      totalSteps: steps.length,
      stepProgress: 100,
    };
  };

  return {
    // State
    status: currentStatus,
    progress,
    currentStep,
    stepDetails: getCurrentStepDetails(),
    processingJobs: processingJobs?.jobs || [],
    isLoading: jobsLoading,

    // Actions
    uploadVideo: uploadVideoMutation.mutateAsync,
    startProcessing: startProcessingMutation.mutateAsync,
    pauseProcessing: pauseProcessingMutation.mutateAsync,
    resumeProcessing: resumeProcessingMutation.mutateAsync,
    stopProcessing: stopProcessingMutation.mutateAsync,
    exportVideo: exportVideoMutation.mutateAsync,

    // Mutation states
    isUploading: uploadVideoMutation.isPending,
    isStartingProcessing: startProcessingMutation.isPending,
    isPausingProcessing: pauseProcessingMutation.isPending,
    isResumingProcessing: resumeProcessingMutation.isPending,
    isStoppingProcessing: stopProcessingMutation.isPending,
    isExporting: exportVideoMutation.isPending,

    // Utility functions
    canPause: currentStatus === 'processing',
    canResume: currentStatus === 'paused',
    canStop: ['processing', 'paused'].includes(currentStatus),
    canExport: currentStatus === 'completed',
    hasError: currentStatus === 'error',
  };
}
