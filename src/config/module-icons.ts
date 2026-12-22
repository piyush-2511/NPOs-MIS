import { ChartColumnIcon, HeartIcon, HouseIcon, IndianRupeeIcon, LandmarkIcon, LayoutGridIcon, MegaphoneIcon, SettingsIcon, UsersIcon, type LucideIcon } from 'lucide-react';

/** One icon for each module, the same in the menu and on Home. */
export const MODULE_ICONS: Record<string, LucideIcon> = {
  home: HouseIcon, dashboard: ChartColumnIcon, program: LayoutGridIcon, finance: IndianRupeeIcon, marketing: MegaphoneIcon, hr: UsersIcon,
  fundraising: HeartIcon, governance: LandmarkIcon, admin: SettingsIcon,
};
