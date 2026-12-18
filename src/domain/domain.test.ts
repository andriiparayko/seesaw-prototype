import { describe, expect, it } from 'vitest';
import { DEFAULT_STUDY_CONFIG as config } from '@/config/studyConfig';
import { computeBalance } from './balance';
import { armLength, distanceRange, findFreeDistance } from './geometry';
import { validateDraft } from './validation';
import type { Box, StudyConfig } from './types';

const box = (over: Partial<Box> & Pick<Box, 'side' | 'sizeId' | 'distance'>): Box => ({
  id: Math.random().toString(36),
  label: 'x',
  ...over,
});

describe('computeBalance', () => {
  it('is neutral with no boxes', () => {
    expect(computeBalance([], config)).toMatchObject({ netTorque: 0, outcome: 0 });
  });

  it('sums weights per side like the beam counters', () => {
    const result = computeBalance(
      [
        box({ side: 'negative', sizeId: 'l', distance: 2 }),
        box({ side: 'positive', sizeId: 'l', distance: 2 }),
        box({ side: 'positive', sizeId: 'm', distance: 1 }),
        box({ side: 'positive', sizeId: 's', distance: 1 }),
      ],
      config,
    );
    expect(result.totals).toEqual({ negative: 5, positive: 9 });
  });

  it('is exactly neutral for a mirrored layout', () => {
    const result = computeBalance(
      [
        box({ side: 'negative', sizeId: 'm', distance: 1.5 }),
        box({ side: 'positive', sizeId: 'm', distance: 1.5 }),
      ],
      config,
    );
    expect(result.outcome).toBe(0);
  });

  it('weights by distance from the fulcrum (lever rule)', () => {
    const near = computeBalance([box({ side: 'positive', sizeId: 'l', distance: 1 })], config);
    const far = computeBalance([box({ side: 'positive', sizeId: 'l', distance: 3 })], config);
    expect(far.outcome).toBeGreaterThan(near.outcome);
    expect(far.netTorque).toBe(15);
  });

  it('keeps the outcome within (-1, 1) and signed towards the heavier side', () => {
    const heavyNegative = Array.from({ length: 20 }, () =>
      box({ side: 'negative', sizeId: 'l', distance: 3 }),
    );
    const { outcome } = computeBalance(heavyNegative, config);
    expect(outcome).toBeLessThan(-0.99);
    expect(outcome).toBeGreaterThanOrEqual(-1);
  });
});

describe('geometry', () => {
  it('splits the beam evenly with a centred fulcrum', () => {
    expect(armLength(config, 'negative')).toBe(4);
    expect(armLength(config, 'positive')).toBe(4);
  });

  it('moving the fulcrum lengthens the opposite arm', () => {
    const shifted: StudyConfig = { ...config, beam: { ...config.beam, fulcrumOffset: 1 } };
    expect(armLength(shifted, 'negative')).toBe(5);
    expect(armLength(shifted, 'positive')).toBe(3);
  });

  it('auto-places boxes without overlap while space remains', () => {
    // A 4 m arm fits three medium boxes side by side.
    const boxes: Box[] = [];
    for (let i = 0; i < 3; i++) {
      const distance = findFreeDistance(config, boxes, 'positive', 'm');
      boxes.push(box({ side: 'positive', sizeId: 'm', distance }));
    }
    const sorted = boxes.map((b) => b.distance).sort((a, b) => a - b);
    const gaps = sorted.slice(1).map((d, i) => d - (sorted[i] ?? 0));
    for (const gap of gaps) {
      expect(gap).toBeGreaterThanOrEqual(0.8);
    }
    const { min, max } = distanceRange(config, 'positive', 0.8);
    for (const d of sorted) {
      expect(d).toBeGreaterThanOrEqual(min);
      expect(d).toBeLessThanOrEqual(max);
    }
  });

  it('falls back to the arm middle (stacking) when the arm is full', () => {
    const boxes: Box[] = [];
    for (let i = 0; i < 4; i++) {
      const distance = findFreeDistance(config, boxes, 'positive', 'm');
      boxes.push(box({ side: 'positive', sizeId: 'm', distance }));
    }
    const { min, max } = distanceRange(config, 'positive', 0.8);
    expect(boxes[3]?.distance).toBeCloseTo((min + max) / 2);
  });
});

describe('validateDraft', () => {
  it('rejects empty and overly long labels and unknown sizes', () => {
    const draft = { label: 'ok', side: 'negative', sizeId: 's' } as const;
    expect(validateDraft({ ...draft, label: '  ' }, config)).toEqual({ label: 'label_required' });
    expect(validateDraft({ ...draft, label: 'x'.repeat(41) }, config)).toEqual({
      label: 'label_too_long',
    });
    expect(validateDraft({ ...draft, sizeId: '?' }, config)).toEqual({ sizeId: 'size_unknown' });
    expect(validateDraft({ label: 'ok', side: 'positive', sizeId: 'l' }, config)).toEqual({});
  });
});
