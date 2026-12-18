/** Scene layout in world metres (y up, fulcrum at the origin). `minPx` = legibility floor. */
export const SCENE = {
  /** Visible world region: the beam plus this margin on each side, and fixed top / bottom. */
  world: { sideMargin: 0.7, top: 4.2, bottom: -1.8 },
  beam: {
    stroke: { width: 0.045, minPx: 1.5 },
    /** Side caption: size relative to the beam thickness, distance from the beam end. */
    caption: { sizeRatio: 0.62, minPx: 7, endInset: 1.25, letterSpacing: 0.01 },
    /** Side totals: font size and distance from the fulcrum. */
    total: { size: 0.34, minPx: 10, offset: 1.1 },
  },
  fulcrum: {
    height: 1.55,
    halfBase: 0.8,
    /** Inset of the lighter inner triangle. */
    inset: 0.22,
    pivotRadius: 0.12,
  },
  gauge: {
    outerRadius: 1.35,
    innerRadius: 1.02,
    /** Needle swing at outcome ±1, radians from vertical. */
    needleSwing: Math.PI * 0.42,
    needleHalfWidth: 0.09,
    /** Needle length as a share of the inner radius. */
    needleReach: 0.96,
    label: { size: 0.15, minPx: 7, gap: 0.08 },
  },
} as const;

/** Device-pixel-ratio cap: sharper than this costs fill rate for no visible gain. */
export const MAX_RESOLUTION = 2;

/** Box styling, as fractions of the box edge unless noted. */
export const BOX_STYLE = {
  cornerRadius: 0.12,
  border: { ratio: 0.02, minPx: 1 },
  selectedBorder: { ratio: 0.085, minPx: 3 },
  shadow: {
    resting: { offset: 0.035, alpha: 0.18 },
    lifted: { offset: 0.12, alpha: 0.28 },
  },
  /** Opacity of a box while it is being dragged. */
  liftedAlpha: 0.85,
  /** Share of the edge available to the label. */
  labelArea: 0.84,
  maxFontSize: 0.24,
  /** Absolute minimum label size, px. */
  minFontSizePx: 6,
} as const;
