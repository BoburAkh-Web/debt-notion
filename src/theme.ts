// Ilova bo'ylab umumiy ranglar va o'lchamlar.
// Kontrast: matn ranglari oq va och fonlarda kamida 4.5:1 (WCAG AA).

export const colors = {
  primary: "#1756C4",
  primaryLight: "#E8F0FD",
  onPrimary: "#FFFFFF",

  danger: "#B3261E",
  dangerLight: "#FDECEC",
  warning: "#8A5A00",
  warningLight: "#FFF4D6",
  success: "#2E7D32",
  successLight: "#E8F5E9",

  text: "#1A1C1E",
  muted: "#5F6368",
  placeholder: "#757B82",
  border: "#D0D5DD",

  background: "#F4F5F7",
  surface: "#FFFFFF",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const fontSize = {
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 30,
} as const;

// bosiladigan elementlarning minimal o'lchamlari (dp)
export const touch = {
  min: 48,
  button: 56,
} as const;
