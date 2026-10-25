import type { IconName } from '@/shared/ui/Icon';
import { paths } from '../paths';

export type NavItem = {
  to: string;
  icon: IconName;
  labelKey: 'nav.home' | 'nav.journey' | 'nav.milestones' | 'nav.profile';
};

// Order matches the mockups. On mobile the "log practice" button sits between journey and milestones.
export const mainNav: readonly NavItem[] = [
  { to: paths.home, icon: 'home', labelKey: 'nav.home' },
  { to: paths.journey, icon: 'calendar', labelKey: 'nav.journey' },
  { to: paths.milestones, icon: 'compass', labelKey: 'nav.milestones' },
  { to: paths.profile, icon: 'user', labelKey: 'nav.profile' },
];
