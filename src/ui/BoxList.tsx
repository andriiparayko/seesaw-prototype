import { sizeOf } from '@/domain/geometry';
import type { Box, StudyConfig } from '@/domain/types';
import { boxDescription, COPY } from './copy';

interface BoxListProps {
  readonly config: StudyConfig;
  readonly boxes: readonly Box[];
  readonly selectedId: string | null;
  readonly onSelect: (id: string) => void;
}

/**
 * Screen-reader and keyboard access to the boxes drawn on the canvas (which is not accessible
 * by itself). Tab to a box, press Enter to select it, then use the toolbar or arrow keys.
 */
export function BoxList({ config, boxes, selectedId, onSelect }: BoxListProps) {
  if (boxes.length === 0) {
    return null;
  }
  return (
    <ul className="visually-hidden-until-focus" aria-label={COPY.boxListLabel}>
      {boxes.map((box) => (
        <li key={box.id}>
          <button
            type="button"
            aria-pressed={box.id === selectedId}
            onClick={() => {
              onSelect(box.id);
            }}
          >
            {boxDescription(
              box.label,
              config.sides[box.side].label,
              sizeOf(config, box.sizeId).label,
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
