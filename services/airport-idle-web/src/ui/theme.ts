import { createLightTheme, Theme } from '@fluentui/react-components';

// Teal brand ramp around #1F7A8C (dark to light).
const brand = { 10: '#031a1f', 20: '#06303a', 30: '#0a4552', 40: '#0d5666', 50: '#116a7c', 60: '#1F7A8C', 70: '#2a8ca0', 80: '#3d9bae', 90: '#54a9ba', 100: '#6bb6c5', 110: '#82c2cf', 120: '#99ced8', 130: '#b0dae1', 140: '#c6e5ea', 150: '#dbf0f3', 160: '#eef9fb' } as const;
export const theme: Theme = {
  ...createLightTheme(brand),
  fontFamilyBase: "Nunito, 'Noto Sans Hebrew', 'Segoe UI Variable', system-ui, -apple-system, sans-serif",
  colorNeutralBackground1: '#fbf6ec', colorNeutralBackground2: '#f5edde', colorNeutralBackground3: '#efe5d1',
  colorNeutralForeground1: '#26323b', colorNeutralStroke1: '#e4d9c3', colorNeutralStroke2: '#ece3d0',
};
