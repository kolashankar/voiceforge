import { 
  Home, 
  Video, 
  Upload, 
  Mic, 
  Users, 
  Settings, 
  CreditCard,
  AudioWaveform,
  Play,
  Edit
} from "lucide-react";
import { Link, useLocation } from "wouter";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

const navigationItems = [
  {
    title: "Dashboard",
    url: "/",
    icon: Home,
  },
  {
    title: "Projects",
    url: "/projects",
    icon: Video,
  },
  {
    title: "Upload Video",
    url: "/upload",
    icon: Upload,
  },
  {
    title: "Voice Library",
    url: "/voices",
    icon: Mic,
  },
];

const toolsItems = [
  {
    title: "Audio Editor",
    url: "/audio-editor",
    icon: AudioWaveform,
  },
  {
    title: "Voice Preview",
    url: "/voice-preview",
    icon: Play,
  },
  {
    title: "Batch Editor",
    url: "/batch-editor",
    icon: Edit,
  },
];

const settingsItems = [
  {
    title: "Subscription",
    url: "/subscription",
    icon: CreditCard,
  },
  {
    title: "Settings",
    url: "/settings",
    icon: Settings,
  },
];

export function AppSidebar() {
  const [location] = useLocation();

  return (
    <Sidebar>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu role="list">
              {navigationItems.map((item) => (
                <SidebarMenuItem key={item.title} role="listitem">
                  <SidebarMenuButton asChild isActive={location === item.url}>
                    <Link 
                      href={item.url} 
                      data-testid={`link-${item.title.toLowerCase().replace(' ', '-')}`}
                      aria-label={`${item.title} ${location === item.url ? '(current page)' : ''}`}
                      aria-current={location === item.url ? 'page' : undefined}
                    >
                      <item.icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Tools</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu role="list">
              {toolsItems.map((item) => (
                <SidebarMenuItem key={item.title} role="listitem">
                  <SidebarMenuButton asChild isActive={location === item.url}>
                    <Link 
                      href={item.url} 
                      data-testid={`link-${item.title.toLowerCase().replace(' ', '-')}`}
                      aria-label={`${item.title} ${location === item.url ? '(current page)' : ''}`}
                      aria-current={location === item.url ? 'page' : undefined}
                    >
                      <item.icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Account</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu role="list">
              {settingsItems.map((item) => (
                <SidebarMenuItem key={item.title} role="listitem">
                  <SidebarMenuButton asChild isActive={location === item.url}>
                    <Link 
                      href={item.url} 
                      data-testid={`link-${item.title.toLowerCase().replace(' ', '-')}`}
                      aria-label={`${item.title} ${location === item.url ? '(current page)' : ''}`}
                      aria-current={location === item.url ? 'page' : undefined}
                    >
                      <item.icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}