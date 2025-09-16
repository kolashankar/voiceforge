import { cn } from "@/lib/utils"
import { cva, type VariantProps } from "class-variance-authority"
import { forwardRef } from "react"

const skeletonVariants = cva(
  "animate-pulse rounded-md bg-muted motion-reduce:animate-none",
  {
    variants: {
      variant: {
        default: "bg-muted",
        shimmer: "bg-gradient-to-r from-muted via-muted-foreground/20 to-muted bg-[length:200%_100%] animate-[shimmer_2s_ease-in-out_infinite] motion-reduce:animate-none motion-reduce:bg-muted",
        pulse: "bg-muted animate-pulse motion-reduce:animate-none",
        wave: "bg-gradient-to-r from-muted via-border to-muted bg-[length:200%_100%] animate-[wave_1.5s_ease-in-out_infinite] motion-reduce:animate-none motion-reduce:bg-muted"
      },
      size: {
        xs: "h-2",
        sm: "h-3",
        default: "h-4",
        lg: "h-5",
        xl: "h-6",
        "2xl": "h-8",
        "3xl": "h-12"
      },
      shape: {
        rectangle: "rounded-md",
        circle: "rounded-full aspect-square",
        rounded: "rounded-lg",
        none: "rounded-none"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      shape: "rectangle"
    }
  }
)

export interface SkeletonProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof skeletonVariants> {
  /** Whether this skeleton is decorative (should be hidden from screen readers) */
  decorative?: boolean;
  /** Screen reader label for non-decorative skeletons */
  label?: string;
}

const Skeleton = forwardRef<HTMLDivElement, SkeletonProps>(({
  className,
  variant,
  size,
  shape,
  decorative = true,
  label,
  ...props
}: SkeletonProps, ref) => {
  const accessibilityProps = decorative
    ? { 'aria-hidden': 'true' as const }
    : {
        role: 'status' as const,
        'aria-label': label || 'Loading content',
        'aria-live': 'polite' as const
      };

  return (
    <div
      ref={ref}
      className={cn(skeletonVariants({ variant, size, shape, className }))}
      {...accessibilityProps}
      {...props}
    />
  )
})

Skeleton.displayName = "Skeleton"

// Specialized skeleton components for common patterns
interface LoadingSkeletonProps {
  lines?: number;
  className?: string;
  variant?: "default" | "shimmer" | "pulse" | "wave";
  /** Whether this skeleton group is decorative */
  decorative?: boolean;
  /** Screen reader label for the loading content */
  label?: string;
}

interface LoadingContainerProps {
  isLoading: boolean;
  children: React.ReactNode;
  label?: string;
  className?: string;
}

/**
 * Container that manages loading state and accessibility
 */
function LoadingContainer({ isLoading, children, label = "Loading content", className }: LoadingContainerProps) {
  return (
    <div
      className={className}
      aria-busy={isLoading}
      aria-live="polite"
      role="status"
      aria-label={isLoading ? label : undefined}
    >
      {children}
    </div>
  )
}

function TextSkeleton({ lines = 1, className, variant = "shimmer", decorative = true, label }: LoadingSkeletonProps) {
  return (
    <div 
      className={cn("space-y-2", className)}
      role={!decorative ? "status" : undefined}
      aria-label={!decorative ? (label || `Loading ${lines} line${lines > 1 ? 's' : ''} of text`) : undefined}
      aria-live={!decorative ? "polite" : undefined}
    >
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          variant={variant}
          decorative={decorative}
          className={cn(
            "h-4",
            i === lines - 1 && lines > 1 ? "w-3/4" : "w-full"
          )}
        />
      ))}
    </div>
  )
}

function AvatarSkeleton({ 
  className, 
  size = "default", 
  decorative = true,
  label
}: { 
  className?: string; 
  size?: "sm" | "default" | "lg";
  decorative?: boolean;
  label?: string;
}) {
  const sizeClasses = {
    sm: "h-8 w-8",
    default: "h-10 w-10",
    lg: "h-12 w-12"
  }
  
  return (
    <Skeleton
      variant="shimmer"
      shape="circle"
      decorative={decorative}
      label={label || "Loading profile picture"}
      className={cn(sizeClasses[size], className)}
    />
  )
}

function CardSkeleton({ className, label = "Loading card content" }: { className?: string; label?: string }) {
  return (
    <div 
      className={cn("rounded-lg border bg-card p-6 shadow-sm", className)}
      role="status"
      aria-label={label}
      aria-live="polite"
    >
      <div className="flex items-center space-x-4">
        <AvatarSkeleton size="lg" decorative={true} />
        <div className="space-y-2 flex-1">
          <Skeleton variant="shimmer" decorative={true} className="h-4 w-3/4" />
          <Skeleton variant="shimmer" decorative={true} className="h-3 w-1/2" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <Skeleton variant="shimmer" decorative={true} className="h-3 w-full" />
        <Skeleton variant="shimmer" decorative={true} className="h-3 w-5/6" />
        <Skeleton variant="shimmer" decorative={true} className="h-3 w-4/5" />
      </div>
      <div className="mt-4 flex justify-between">
        <Skeleton variant="shimmer" decorative={true} className="h-8 w-20" />
        <Skeleton variant="shimmer" decorative={true} className="h-8 w-16" />
      </div>
    </div>
  )
}

function StatCardSkeleton({ className, label = "Loading statistics" }: { className?: string; label?: string }) {
  return (
    <div 
      className={cn("rounded-lg border bg-card p-6 shadow-sm", className)}
      role="status"
      aria-label={label}
      aria-live="polite"
    >
      <div className="space-y-2">
        <Skeleton variant="shimmer" decorative={true} className="h-3 w-3/4" />
        <Skeleton variant="shimmer" decorative={true} className="h-8 w-1/2" />
      </div>
    </div>
  )
}

function ListItemSkeleton({ className, label = "Loading list item" }: { className?: string; label?: string }) {
  return (
    <div 
      className={cn("flex items-center space-x-4 p-4", className)}
      role="status"
      aria-label={label}
      aria-live="polite"
    >
      <AvatarSkeleton decorative={true} />
      <div className="space-y-2 flex-1">
        <Skeleton variant="shimmer" decorative={true} className="h-4 w-3/4" />
        <Skeleton variant="shimmer" decorative={true} className="h-3 w-1/2" />
      </div>
      <div className="space-y-2">
        <Skeleton variant="shimmer" decorative={true} className="h-6 w-16" />
        <Skeleton variant="shimmer" decorative={true} className="h-8 w-20" />
      </div>
    </div>
  )
}

function VideoSkeleton({ className, label = "Loading video player" }: { className?: string; label?: string }) {
  return (
    <div 
      className={cn("space-y-4", className)}
      role="status"
      aria-label={label}
      aria-live="polite"
    >
      {/* Video player skeleton */}
      <div className="aspect-video bg-muted rounded-lg flex items-center justify-center" aria-hidden="true">
        <div className="w-16 h-16 rounded-full bg-muted-foreground/20 flex items-center justify-center">
          <div className="w-6 h-6 border-l-2 border-primary animate-spin rounded-full motion-reduce:animate-none" />
        </div>
      </div>
      
      {/* Controls skeleton */}
      <div className="flex items-center space-x-4" aria-hidden="true">
        <Skeleton variant="shimmer" shape="circle" decorative={true} className="h-8 w-8" />
        <Skeleton variant="shimmer" decorative={true} className="h-2 flex-1" />
        <Skeleton variant="shimmer" decorative={true} className="h-4 w-16" />
      </div>
      
      {/* Waveform skeleton */}
      <div className="h-20 bg-muted rounded-md flex items-end justify-center space-x-1 p-2" aria-hidden="true">
        {Array.from({ length: 50 }).map((_, i) => (
          <div
            key={i}
            className="bg-muted-foreground/30 rounded-sm animate-pulse motion-reduce:animate-none"
            style={{
              width: '2px',
              height: `${Math.random() * 60 + 20}%`,
              animationDelay: `${i * 0.05}s`
            }}
          />
        ))}
      </div>
    </div>
  )
}

function VoiceCardSkeleton({ className, label = "Loading voice option" }: { className?: string; label?: string }) {
  return (
    <div 
      className={cn("rounded-lg border bg-card p-4 shadow-sm", className)}
      role="status"
      aria-label={label}
      aria-live="polite"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3">
          <AvatarSkeleton size="lg" decorative={true} />
          <div className="space-y-2">
            <Skeleton variant="shimmer" decorative={true} className="h-4 w-24" />
            <Skeleton variant="shimmer" decorative={true} className="h-3 w-16" />
          </div>
        </div>
        <Skeleton variant="shimmer" decorative={true} className="h-6 w-12" />
      </div>
      
      <div className="space-y-3">
        <Skeleton variant="shimmer" decorative={true} className="h-3 w-full" />
        <Skeleton variant="shimmer" decorative={true} className="h-3 w-4/5" />
        
        <div className="flex items-center space-x-2 pt-2">
          <Skeleton variant="shimmer" decorative={true} className="h-8 w-20" />
          <Skeleton variant="shimmer" decorative={true} className="h-8 w-16" />
        </div>
      </div>
    </div>
  )
}

// Dashboard specific skeletons
function DashboardStatsSkeleton() {
  return (
    <div 
      className="grid grid-cols-1 md:grid-cols-4 gap-6"
      role="status"
      aria-label="Loading dashboard statistics"
      aria-live="polite"
    >
      {Array.from({ length: 4 }).map((_, i) => (
        <StatCardSkeleton 
          key={i} 
          label={`Loading statistic ${i + 1} of 4`}
        />
      ))}
    </div>
  )
}

function DashboardActionsSkeleton() {
  return (
    <div 
      className="grid grid-cols-1 md:grid-cols-3 gap-6"
      role="status"
      aria-label="Loading quick actions"
      aria-live="polite"
    >
      {Array.from({ length: 3 }).map((_, i) => (
        <CardSkeleton 
          key={i} 
          label={`Loading action ${i + 1} of 3`}
        />
      ))}
    </div>
  )
}

function DashboardProjectsSkeleton() {
  return (
    <div 
      className="rounded-lg border bg-card shadow-sm"
      role="status"
      aria-label="Loading recent projects"
      aria-live="polite"
    >
      <div className="p-6 border-b">
        <Skeleton variant="shimmer" decorative={true} className="h-6 w-40" />
      </div>
      <div className="p-6 space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <ListItemSkeleton 
            key={i} 
            label={`Loading project ${i + 1} of 3`}
          />
        ))}
      </div>
    </div>
  )
}

export {
  Skeleton,
  LoadingContainer,
  TextSkeleton,
  AvatarSkeleton,
  CardSkeleton,
  StatCardSkeleton,
  ListItemSkeleton,
  VideoSkeleton,
  VoiceCardSkeleton,
  DashboardStatsSkeleton,
  DashboardActionsSkeleton,
  DashboardProjectsSkeleton
}
