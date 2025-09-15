import { Link, useLocation } from "wouter";
import { useFirebaseAuth } from "@/hooks/auth/use-firebase-auth";

export function Sidebar() {
  const [location] = useLocation();
  const { user } = useFirebaseAuth();

  const navigation = [
    { name: 'Dashboard', href: '/', icon: 'fas fa-home' },
    { name: 'Projects', href: '/projects', icon: 'fas fa-folder-open' },
    { name: 'Upload Video', href: '/upload', icon: 'fas fa-cloud-upload-alt' },
    { name: 'Voice Library', href: '/voices', icon: 'fas fa-language' },
    { name: 'Analytics', href: '/analytics', icon: 'fas fa-chart-line' },
  ];

  const tools = [
    { name: 'Audio Analysis', href: '/tools/audio', icon: 'fas fa-waveform-lines' },
    { name: 'Caption Editor', href: '/tools/captions', icon: 'fas fa-closed-captioning' },
    { name: 'Voice Cloning', href: '/tools/cloning', icon: 'fas fa-palette' },
  ];

  return (
    <aside className="w-64 bg-card border-r border-border flex flex-col" data-testid="sidebar-navigation">
      {/* Logo & Brand */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-gradient-to-br from-primary to-secondary rounded-lg flex items-center justify-center">
            <i className="fas fa-microphone text-white text-sm"></i>
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground">VoiceCraft AI</h1>
            <p className="text-xs text-muted-foreground">Video Dubbing Studio</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-2">
        {navigation.map((item) => {
          const isActive = location === item.href || (item.href !== '/' && location.startsWith(item.href));
          
          return (
            <Link key={item.name} href={item.href}>
              <a className={`flex items-center space-x-3 px-3 py-2 rounded-md transition-colors ${
                isActive 
                  ? 'bg-primary/10 text-primary' 
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`} data-testid={`nav-${item.name.toLowerCase().replace(/\s+/g, '-')}`}>
                <i className={`${item.icon} w-4`}></i>
                <span className="font-medium">{item.name}</span>
              </a>
            </Link>
          );
        })}
        
        <div className="pt-4 border-t border-border mt-4">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2 px-3">Tools</p>
          {tools.map((tool) => {
            const isActive = location === tool.href;
            
            return (
              <Link key={tool.name} href={tool.href}>
                <a className={`flex items-center space-x-3 px-3 py-2 rounded-md transition-colors ${
                  isActive 
                    ? 'bg-primary/10 text-primary' 
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`} data-testid={`tool-${tool.name.toLowerCase().replace(/\s+/g, '-')}`}>
                  <i className={`${tool.icon} w-4`}></i>
                  <span>{tool.name}</span>
                </a>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* User Profile */}
      {user && (
        <div className="p-4 border-t border-border">
          <div className="flex items-center space-x-3">
            <img 
              src={user.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || user.username)}&background=6366f1&color=ffffff`}
              alt="User profile" 
              className="w-8 h-8 rounded-full"
              data-testid="img-avatar"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate" data-testid="text-username">
                {user.displayName || user.username}
              </p>
              <p className="text-xs text-muted-foreground truncate" data-testid="text-user-plan">
                {user.subscriptionPlan || 'Free'} Plan
              </p>
            </div>
            <Link href="/settings">
              <button className="text-muted-foreground hover:text-foreground" data-testid="button-settings">
                <i className="fas fa-cog text-sm"></i>
              </button>
            </Link>
          </div>
        </div>
      )}
    </aside>
  );
}
