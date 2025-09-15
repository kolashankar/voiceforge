import { Button } from "@/components/ui/button";

interface TopBarProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function TopBar({ title, subtitle, actions }: TopBarProps) {
  return (
    <header className="h-16 bg-card border-b border-border flex items-center justify-between px-6" data-testid="topbar-header">
      <div className="flex items-center space-x-4">
        <h2 className="text-xl font-semibold text-foreground" data-testid="text-page-title">{title}</h2>
        {subtitle && (
          <span className="text-sm text-muted-foreground" data-testid="text-page-subtitle">{subtitle}</span>
        )}
      </div>
      {actions && (
        <div className="flex items-center space-x-3" data-testid="topbar-actions">
          {actions}
        </div>
      )}
    </header>
  );
}
