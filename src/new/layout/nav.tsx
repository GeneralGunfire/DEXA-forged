import {
  Bell, BookOpen, Briefcase, CalendarDays, Database, FileText, FolderOpen, Globe2, Image, Landmark, LayoutGrid,
  ListChecks, MessageSquareHeart, Settings, Waypoints, Monitor, Network, Layers, Scale, Gauge, Boxes, PackageCheck, type LucideIcon,
} from 'lucide-react'

export type NavLeaf = { label: string; to: string; icon: LucideIcon }
export type NavGroup = { id: string; label: string; icon: LucideIcon; items: NavLeaf[] }

export const ALL_GROUPS: NavGroup[] = [
  {
    id: 'admin', label: 'Admin', icon: LayoutGrid,
    items: [
      { label: 'Calendar', to: '/new/admin/calendar', icon: CalendarDays },
      { label: 'Announcements', to: '/new/admin/announcements', icon: Bell },
      { label: 'Branding', to: '/new/admin/branding', icon: Image },
      { label: 'Feedback', to: '/new/admin/feedback', icon: MessageSquareHeart },
      { label: 'Screen share', to: '/new/admin/screen-share', icon: Monitor },
      { label: 'Mind maps', to: '/new/admin/mind-maps', icon: Network },
      { label: 'Settings', to: '/new/admin/settings', icon: Settings },
    ],
  },
  {
    id: 'documentation', label: 'Documentation', icon: BookOpen,
    items: [
      { label: 'Databases', to: '/new/documentation/databases', icon: Database },
      { label: 'Estate overview', to: '/new/documentation/estate-overview', icon: Globe2 },
      { label: 'Documents', to: '/new/documentation/documents', icon: FolderOpen },
      { label: 'Reports', to: '/new/documentation/reports', icon: FileText },
    ],
  },
  {
    id: 'work', label: 'Work', icon: Briefcase,
    items: [
      { label: 'Plan', to: '/new/work/plan', icon: ListChecks },
      { label: 'Progress', to: '/new/work/progress', icon: Waypoints },
      { label: 'Estate', to: '/new/work/estate', icon: Landmark },
    ],
  },
  {
    id: 'platforms', label: 'Platforms', icon: Layers,
    items: [
      { label: 'Overview', to: '/new/platforms/overview', icon: Gauge },
      { label: 'Requirements', to: '/new/platforms/requirements', icon: ListChecks },
      { label: 'Decisions and questions', to: '/new/platforms/decisions', icon: Scale },
      { label: 'Plan', to: '/new/platforms/plan', icon: Boxes },
      { label: 'Progress', to: '/new/platforms/progress', icon: Waypoints },
      { label: 'Built platforms', to: '/new/platforms/built', icon: PackageCheck },
      { label: 'System map', to: '/new/platforms/system-map', icon: Network },
      { label: 'Documents', to: '/new/platforms/documents', icon: FolderOpen },
    ],
  },
]

export const GROUPS: NavGroup[] = ALL_GROUPS

export const ALL_LEAVES = ALL_GROUPS.flatMap((g) => g.items)
