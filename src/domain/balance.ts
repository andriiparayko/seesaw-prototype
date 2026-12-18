import { BALANCE_DEADZONE } from './constants';
import { sizeOf } from './geometry';
import type { Box, Side, StudyConfig } from './types';

export interface BalanceResult {
  /** Sum of box weights per side (the numbers shown on the beam). */
  readonly totals: Readonly<Record<Side, number>>;
  /** Sum of weight × distance per side. */
  readonly torques: Readonly<Record<Side, number>>;
  /** positive − negative torque. */
  readonly netTorque: number;
  /**
   * Normalised result in [-1, 1]: -1 = fully negative outcome, +1 = fully positive.
   * This, not the rendered physics, is the value recorded for research.
   */
  readonly outcome: number;
}

const zeroBySide = (): Record<Side, number> => ({ negative: 0, positive: 0 });

/** tanh(-0) is -0; records should contain a plain 0. */
const withoutNegativeZero = (value: number): number => (value === 0 ? 0 : value);

/**
 * Deterministic balance model. The visual seesaw is driven towards the angle derived from
 * `outcome`, so what participants see always matches what is recorded.
 */
export function computeBalance(boxes: readonly Box[], config: StudyConfig): BalanceResult {
  const totals = zeroBySide();
  const torques = zeroBySide();

  for (const box of boxes) {
    const { weight } = sizeOf(config, box.sizeId);
    totals[box.side] += weight;
    torques[box.side] += weight * box.distance;
  }

  const netTorque = torques.positive - torques.negative;
  const outcome = Math.tanh(netTorque / config.balance.torqueScale);

  return { totals, torques, netTorque, outcome: withoutNegativeZero(outcome) };
}

/** The side the scale leans towards, or `null` when it is (practically) level. */
export function leaningSide(outcome: number): Side | null {
  if (Math.abs(outcome) <= BALANCE_DEADZONE) {
    return null;
  }
  return outcome > 0 ? 'positive' : 'negative';
}
