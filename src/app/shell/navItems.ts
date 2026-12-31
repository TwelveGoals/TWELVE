import type { IconName } from '@/shared/ui/Icon';
import { paths } from '../paths';

export type NavItem = {
  to: string;
  icon: IconName;
  labelKey: 'nav.home' | 'nav.journey' | 'nav.milestones' | 'nav.settings';
};

// Order matches the mockups. On mobile the "log practice" button sits between journey and milestones.
// The person icon opens settings (pre-launch check, 30.12): the profile screen is not built yet.
export const mainNav: readonly NavItem[] = [
  { to: paths.home, icon: 'home', labelKey: 'nav.home' },
  { to: paths.journey, icon: 'calendar', labelKey: 'nav.journey' },
  { to: paths.milestones, icon: 'compass', labelKey: 'nav.milestones' },
  { to: paths.settings, icon: 'user', labelKey: 'nav.settings' },
];
