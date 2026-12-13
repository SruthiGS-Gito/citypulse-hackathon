import { Activity, Compass, Cpu, Headphones, House, ScanLine, Ticket } from 'lucide-react-native';

/** The app lives under /app; "/" is the public landing page. */
export type Href =
  | '/app'
  | '/app/explore'
  | '/app/crowdpulse'
  | '/app/audio'
  | '/app/pass'
  | '/app/settings'
  | '/app/more'
  | '/app/scanner'
  | '/app/system';

export interface NavItem {
  href: Href;
  label: string;
  icon: typeof House;
  module: string;
}

/** Sidebar rail and phone tabs: the same five places (DESIGN.md). Settings and demo tools live
 * in the avatar menu. */
export const SIDEBAR: NavItem[] = [
  { href: '/app', label: 'Home', icon: House, module: 'Crowd & Map' },
  { href: '/app/explore', label: 'Explore', icon: Compass, module: 'Crowd & Map' },
  { href: '/app/crowdpulse', label: 'CrowdPulse', icon: Activity, module: 'Crowd & Map' },
  { href: '/app/audio', label: 'Audio', icon: Headphones, module: 'Audio Guide' },
  { href: '/app/pass', label: 'Pass', icon: Ticket, module: 'Wallet' },
];

/** Phone bottom tabs. */
export const TABS: NavItem[] = SIDEBAR;

/** Demo tools: in the avatar menu's "Demo tools" group. */
export const DEMO: NavItem[] = [
  { href: '/app/scanner', label: 'Staff scanner (demo)', icon: ScanLine, module: 'Demo tools' },
  { href: '/app/system', label: 'System Intelligence', icon: Cpu, module: 'Demo tools' },
];

/** Routes that light up a nav item even though they aren't one (detail pages, More's children). */
const PARENT: Record<string, Href> = { '/app/attraction': '/app/explore', '/app/plan': '/app' };

export const isActive = (pathname: string, href: string) => {
  const parent = Object.entries(PARENT).find(([p]) => pathname === p || pathname.startsWith(`${p}/`))?.[1];
  const path = parent ?? pathname;
  return href === '/app' ? path === '/app' : path === href || path.startsWith(`${href}/`);
};
