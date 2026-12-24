import type { Stage } from '@/domain/approval';

// Each box is as tall as the invoices it shows, and the wires between boxes follow from that.

export const MAP_WIDTH = 860;
export const BOX_WIDTH = 248;
/** Invoices shown per box. The rest go behind an "n more" button. */
export const VISIBLE = 3;

const COLUMNS = [2, 306, 610] as const;
const HEADER = 78;
const ROW = 48;
const MORE_BUTTON = 34;
const MIDDLE = BOX_WIDTH / 2;

type Place = { stage: Stage; x: number; y: number; height: number };

const boxHeight = (count: number) =>
  HEADER + Math.min(count, VISIBLE) * ROW + (count > VISIBLE ? MORE_BUTTON : 0);

export function layoutMap(counts: Record<Stage, number>) {
  const height = (stage: Stage) => boxHeight(counts[stage]);
  const [left, center, right] = COLUMNS;
  // Three rows: received on top, then the main path, then where each branch goes.
  const row2 = Math.max(122, height('received') + 40);
  const row3 = row2 + Math.max(height('review'), height('manager'), height('ready')) + 62;

  const place = (stage: Stage, x: number, y: number): Place => ({
    stage,
    x,
    y,
    height: height(stage),
  });
  const boxes = [
    place('received', left, 0),
    place('review', left, row2),
    place('returned', left, row3),
    place('manager', center, row2),
    place('director', center, row3),
    place('ready', right, row2),
    place('exported', right, row3),
  ];

  const leftEnd = left + BOX_WIDTH;
  const centerEnd = center + BOX_WIDTH;
  const wires = {
    receivedToReview: `M${left + MIDDLE} ${height('received')}V${row2}`,
    reviewToReturned: `M${left + MIDDLE} ${row2 + height('review')}V${row3}`,
    reviewToManager: `M${leftEnd} ${row2 + 48}H${center}`,
    reviewToReady: `M${leftEnd} ${row2 + 28}h20q12 0 12-12V${row2 - 38}q0-12 12-12H${right + MIDDLE - 12}q12 0 12 12V${row2}`,
    managerToReady: `M${centerEnd} ${row2 + 48}H${right}`,
    managerToDirector: `M${center + MIDDLE} ${row2 + height('manager')}V${row3}`,
    directorToReady: `M${centerEnd} ${row3 + 40}h22q12 0 12-12V${row2 + 72}q0-12 12-12H${right}`,
    readyToExported: `M${right + MIDDLE} ${row2 + height('ready')}V${row3}`,
  };

  return {
    boxes,
    wires: Object.values(wires),
    labels: {
      noSignoff: { left: center + MIDDLE, top: row2 - 50 },
      twoSignoffs: { left: center + MIDDLE, top: row3 - 26 },
      returned: { left: left + MIDDLE, top: row3 - 26 },
    },
    height: row3 + Math.max(height('returned'), height('director'), height('exported')) + 8,
  };
}
