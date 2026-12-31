import type { IconName } from '@/shared/ui/Icon';
import { paths } from '../paths';

export type NavItem = {
  to: string;
  icon: IconName;
  labelKey: 'nav.home' | 'nav.journey' | 'nav.milestones' | 'nav.settings';
};

// Order matches the mockups. On mobile the "log practice" button sits between journey and milestones.
// The fourth item opens settings (pre-launch check, 30.12), with a gear (31.12): the profile
// screen is not built yet; it comes back as its own item when it is.
export const mainNav: readonly NavItem[] = [
  { to: paths.home, icon: 'home', labelKey: 'nav.home' },
  { to: paths.journey, icon: 'calendar', labelKey: 'nav.journey' },
  { to: paths.milestones, icon: 'compass', labelKey: 'nav.milestones' },
  { to: paths.settings, icon: 'gear', labelKey: 'nav.settings' },
];
