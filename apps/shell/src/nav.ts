import { Activity, Compass, Headphones, House, ScanLine, Ticket } from 'lucide-react-native';

export interface NavItem {
  href: '/' | '/explore' | '/pass' | '/audio' | '/scanner' | '/system';
  label: string;
  icon: typeof House;
  group: 'visitor' | 'demo';
  module: string;
}

export const NAV: NavItem[] = [
  { href: '/', label: 'Home', icon: House, group: 'visitor', module: 'Crowd & Map' },
  { href: '/explore', label: 'Explore', icon: Compass, group: 'visitor', module: 'Crowd & Map' },
  { href: '/pass', label: 'Pass', icon: Ticket, group: 'visitor', module: 'Wallet' },
  { href: '/audio', label: 'Audio', icon: Headphones, group: 'visitor', module: 'Audio Guide' },
  { href: '/scanner', label: 'Gate Scanner', icon: ScanLine, group: 'demo', module: 'Demo tools' },
  { href: '/system', label: 'System View', icon: Activity, group: 'demo', module: 'Demo tools' },
];

export const isActive = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
