/**
 * VNS App color tokens.
 *
 * Purple + gold palette derived from the VIP Number Shop logo, tuned so all
 * foreground/background and UI boundary pairs meet WCAG 2.2 Level AA contrast.
 */

export interface ColorTokens {
  primary: string;
  primaryDark: string;
  onPrimary: string;
  accent: string;
  onAccent: string;
  accentText: string;
  background: string;
  surface: string;
  border: string;
  inputBorder: string;
  badgeNeutralBg: string;
  onBadgeNeutral: string;
  focusRing: string;
  textPrimary: string;
  textSecondary: string;
  success: string;
  danger: string;
}

export const lightColors: ColorTokens = {
  primary: '#4A2C6F', // royal purple (brand)
  primaryDark: '#33204D',
  onPrimary: '#FFFFFF', // 11.16:1 on #4A2C6F
  accent: '#F4C430', // gold fill — VIP tags, badges & accent buttons
  onAccent: '#0F172A', // 10.87:1 on #F4C430
  accentText: '#855D00', // 5.89:1 on #FFFFFF, 5.63:1 on #F8FAFC, 5.29:1 on tag tint
  background: '#FFFFFF',
  surface: '#F8FAFC',
  border: '#E2E8F0',
  inputBorder: '#64748B', // 4.76:1 on #FFFFFF, 4.55:1 on #F8FAFC
  badgeNeutralBg: '#475569',
  onBadgeNeutral: '#FFFFFF', // 7.58:1 on #475569
  focusRing: '#1D4ED8', // 6.70:1 on #FFFFFF, 6.41:1 on #F8FAFC, 4.08:1 on #F4C430
  textPrimary: '#0F172A',
  textSecondary: '#64748B',
  success: '#15803D', // 5.02:1 on #FFFFFF, 4.79:1 on #F8FAFC
  danger: '#DC2626',
};

/**
 * Dark variant derived from the same brand hues so `userInterfaceStyle:
 * automatic` looks intentional while satisfying WCAG 2.2 AA contrast.
 */
export const darkColors: ColorTokens = {
  primary: '#7350BF', // 5.79:1 with #FFFFFF onPrimary, 3.25:1 border on #0B1120
  primaryDark: '#4A2C6F',
  onPrimary: '#FFFFFF',
  accent: '#FBD24E', // gold fill
  onAccent: '#0F172A', // 12.27:1 on #FBD24E
  accentText: '#FBD24E', // 12.94:1 on #0B1120, 12.27:1 on #0F172A, 9.13:1 on tag tint
  background: '#0B1120',
  surface: '#0F172A',
  border: '#1E293B',
  inputBorder: '#73849C', // 4.94:1 on #0B1120, 4.68:1 on #0F172A
  badgeNeutralBg: '#334155',
  onBadgeNeutral: '#F8FAFC', // 9.90:1 on #334155
  focusRing: '#7DD3FC', // 12.15:1 on #0B1120, 11.52:1 on #0F172A, 3.74:1 on #7350BF
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  success: '#22C55E',
  danger: '#F87171',
};
