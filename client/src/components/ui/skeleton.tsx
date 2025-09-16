import { cn } from "@/lib/utils"
import { cva, type VariantProps } from "class-variance-authority"

const skeletonVariants = cva(
  "animate-pulse rounded-md bg-muted",
  {
    variants: {
      variant: {
        default: "bg-muted",
        shimmer: "bg-gradient-to-r from-muted via-muted-foreground/20 to-muted bg-[length:200%_100%] animate-[shimmer_2s_ease-in-out_infinite]",
        pulse: "bg-muted animate-pulse",
        wave: "bg-gradient-to-r from-muted via-border to-muted bg-[length:200%_100%] animate-[wave_1.5s_ease-in-out_infinite]"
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
    VariantProps<typeof skeletonVariants> {}

function Skeleton({
  className,
  variant,
  size,
  shape,
  ...props
}: SkeletonProps) {
  return (
    <div
      className={cn(skeletonVariants({ variant, size, shape, className }))}
      {...props}
    />
  )
}

// Specialized skeleton components for common patterns
interface LoadingSkeletonProps {
  lines?: number;
  className?: string;
  variant?: "default" | "shimmer" | "pulse" | "wave";
}

function TextSkeleton({ lines = 1, className, variant = "shimmer" }: LoadingSkeletonProps) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          variant={variant}
          className={cn(
            "h-4",
            i === lines - 1 && lines > 1 ? "w-3/4" : "w-full"
          )}
        />
      ))}
    </div>
  )
}

function AvatarSkeleton({ className, size = "default" }: { className?: string; size?: "sm" | "default" | "lg" }) {
  const sizeClasses = {
    sm: "h-8 w-8",
    default: "h-10 w-10",
    lg: "h-12 w-12"
  }
  
  return (
    <Skeleton
      variant="shimmer"
      shape="circle"
      className={cn(sizeClasses[size], className)}
    />
  )
}

function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-lg border bg-card p-6 shadow-sm", className)}>
      <div className="flex items-center space-x-4">
        <AvatarSkeleton size="lg" />
        <div className="space-y-2 flex-1">
          <Skeleton variant="shimmer" className="h-4 w-3/4" />
          <Skeleton variant="shimmer" className="h-3 w-1/2" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <Skeleton variant="shimmer" className="h-3 w-full" />
        <Skeleton variant="shimmer" className="h-3 w-5/6" />
        <Skeleton variant="shimmer" className="h-3 w-4/5" />
      </div>
      <div className="mt-4 flex justify-between">
        <Skeleton variant="shimmer" className="h-8 w-20" />
        <Skeleton variant="shimmer" className="h-8 w-16" />
      </div>
    </div>
  )
}

function StatCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-lg border bg-card p-6 shadow-sm", className)}>
      <div className="space-y-2">
        <Skeleton variant="shimmer" className="h-3 w-3/4" />
        <Skeleton variant="shimmer" className="h-8 w-1/2" />
      </div>
    </div>
  )
}

function ListItemSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center space-x-4 p-4", className)}>
      <AvatarSkeleton />
      <div className="space-y-2 flex-1">
        <Skeleton variant="shimmer" className="h-4 w-3/4" />
        <Skeleton variant="shimmer" className="h-3 w-1/2" />
      </div>
      <div className="space-y-2">
        <Skeleton variant="shimmer" className="h-6 w-16" />
        <Skeleton variant="shimmer" className="h-8 w-20" />
      </div>
    </div>
  )
}

function VideoSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-4", className)}>
      {/* Video player skeleton */}
      <div className="aspect-video bg-muted rounded-lg flex items-center justify-center">
        <div className="w-16 h-16 rounded-full bg-muted-foreground/20 flex items-center justify-center">
          <div className="w-6 h-6 border-l-2 border-primary animate-spin rounded-full" />
        </div>
      </div>
      
      {/* Controls skeleton */}
      <div className="flex items-center space-x-4">
        <Skeleton variant="shimmer" shape="circle" className="h-8 w-8" />
        <Skeleton variant="shimmer" className="h-2 flex-1" />
        <Skeleton variant="shimmer" className="h-4 w-16" />
      </div>
      
      {/* Waveform skeleton */}
      <div className="h-20 bg-muted rounded-md flex items-end justify-center space-x-1 p-2">
        {Array.from({ length: 50 }).map((_, i) => (
          <div
            key={i}
            className="bg-muted-foreground/30 rounded-sm animate-pulse"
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

function VoiceCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-lg border bg-card p-4 shadow-sm", className)}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3">
          <AvatarSkeleton size="lg" />
          <div className="space-y-2">
            <Skeleton variant="shimmer" className="h-4 w-24" />
            <Skeleton variant="shimmer" className="h-3 w-16" />
          </div>
        </div>
        <Skeleton variant="shimmer" className="h-6 w-12" />
      </div>
      
      <div className="space-y-3">
        <Skeleton variant="shimmer" className="h-3 w-full" />
        <Skeleton variant="shimmer" className="h-3 w-4/5" />
        
        <div className="flex items-center space-x-2 pt-2">
          <Skeleton variant="shimmer" className="h-8 w-20" />
          <Skeleton variant="shimmer" className="h-8 w-16" />
        </div>
      </div>
    </div>
  )
}

// Dashboard specific skeletons
function DashboardStatsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
      {Array.from({ length: 4 }).map((_, i) => (
        <StatCardSkeleton key={i} />
      ))}
    </div>
  )
}

function DashboardActionsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {Array.from({ length: 3 }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  )
}

function DashboardProjectsSkeleton() {
  return (
    <div className="rounded-lg border bg-card shadow-sm">
      <div className="p-6 border-b">
        <Skeleton variant="shimmer" className="h-6 w-40" />
      </div>
      <div className="p-6 space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <ListItemSkeleton key={i} />
        ))}
      </div>
    </div>
  )
}

export {
  Skeleton,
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
