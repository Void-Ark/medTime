export type ThemeMode = "light" | "dark";

export type AppColors = {
  primary: string;
  secondary: string;
  background: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textSecondary: string;
  textOnPrimary: string;
  placeholder: string;
  border: string;
  danger: string;
  warning: string;
  success: string;
  cardPending: string;
  cardTaken: string;
  cardSkipped: string;
  cardMissed: string;
  inputBackground: string;
  switchTrackOff: string;
  headerGradient: [string, string];
  splashGradient: [string, string];
};

export const lightColors: AppColors = {
  primary: "#67fc67",
  secondary: "#026e02",
  background: "#f0f0f0",
  surface: "#ffffff",
  surfaceMuted: "#f5f5f5",
  text: "#333333",
  textSecondary: "#666666",
  textOnPrimary: "#ffffff",
  placeholder: "#888888",
  border: "#026e02",
  danger: "#d32f2f",
  warning: "#ef6c00",
  success: "#2f6f2f",
  cardPending: "#ffbcbc",
  cardTaken: "#c5ffc5",
  cardSkipped: "#e8e8e8",
  cardMissed: "#ffe0b2",
  inputBackground: "#ffffff",
  switchTrackOff: "#cccccc",
  headerGradient: ["#67fc67", "#026e02"],
  splashGradient: ["#86f386", "#014901"],
};

export const darkColors: AppColors = {
  primary: "#4caf50",
  secondary: "#81c784",
  background: "#121212",
  surface: "#1e1e1e",
  surfaceMuted: "#2a2a2a",
  text: "#f0f0f0",
  textSecondary: "#b0b0b0",
  textOnPrimary: "#ffffff",
  placeholder: "#888888",
  border: "#4caf50",
  danger: "#ef5350",
  warning: "#ffb74d",
  success: "#81c784",
  cardPending: "#4a2c2c",
  cardTaken: "#1b3d1b",
  cardSkipped: "#333333",
  cardMissed: "#4a3a1f",
  inputBackground: "#2a2a2a",
  switchTrackOff: "#555555",
  headerGradient: ["#1b5e20", "#0d3b12"],
  splashGradient: ["#1b5e20", "#051a08"],
};

const theme = {
  colors: lightColors,
  fontSizes: {
    xs: 14,
    sm: 16,
    md: 18,
    lg: 20,
    xl: 22,
    xxl: 26,
  },
  radii: {
    sm: 6,
    md: 10,
    lg: 14,
    xl: 20,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
  },
  fonts: {
    regular: "ComicRegular",
    bold: "ComicBold",
  },
};

export default theme;
