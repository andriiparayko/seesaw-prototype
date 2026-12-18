import type { Side } from '@/domain/types';

/** Visual tokens for the canvas. Kept in one place so a restyle touches one file. */
export const theme = {
  background: 0x4f6fad,
  fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  beam: { fill: 0xeee8f5, stroke: 0x8e5bb5, label: 0x7a55a8, total: 0x1d1d1f },
  fulcrum: { fill: 0x6c3f9a, inner: 0x8e5bb5, pivot: 0x3b2157 },
  gauge: { negative: 0xe0473f, positive: 0x7cb342, needle: 0x2d8fd5 },
  box: {
    fill: 0xffffff,
    border: 0xd6d9e0,
    selected: 0x22d322,
    shadow: 0x1b2a4a,
    text: { negative: 0xd9534f, positive: 0x5a9e3a } satisfies Record<Side, number>,
  },
} as const;
