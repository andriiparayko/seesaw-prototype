import { CanvasTextMetrics, TextStyle, type TextStyleOptions } from 'pixi.js';

export interface FitOptions {
  readonly maxWidth: number;
  readonly maxHeight: number;
  readonly maxFontSize: number;
  readonly minFontSize: number;
}

/**
 * Largest font size at which the word-wrapped text fits the box without splitting words.
 * Only if nothing fits at the minimum size are long words broken. Runs when a label or the
 * layout changes, never per frame.
 */
export function fitTextStyle(text: string, base: TextStyleOptions, fit: FitOptions): TextStyle {
  const style = new TextStyle({
    ...base,
    wordWrap: true,
    breakWords: false,
    wordWrapWidth: fit.maxWidth,
    align: 'center',
  });

  const fitsWholeWords = applyLargestFittingSize(text, style, fit);
  if (fitsWholeWords) {
    return style;
  }

  style.breakWords = true;
  const fitsBrokenWords = applyLargestFittingSize(text, style, fit);
  if (!fitsBrokenWords) {
    style.fontSize = fit.minFontSize;
  }
  return style;
}

/** Sets the largest font size (down to the minimum) at which the text fits; false if none. */
function applyLargestFittingSize(text: string, style: TextStyle, fit: FitOptions): boolean {
  for (let size = Math.floor(fit.maxFontSize); size >= fit.minFontSize; size--) {
    style.fontSize = size;
    if (fitsInto(text, style, fit)) {
      return true;
    }
  }
  return false;
}

function fitsInto(text: string, style: TextStyle, fit: FitOptions): boolean {
  const metrics = CanvasTextMetrics.measureText(text, style);
  return metrics.width <= fit.maxWidth && metrics.height <= fit.maxHeight;
}
