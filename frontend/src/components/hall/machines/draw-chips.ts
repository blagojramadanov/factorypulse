import { getChipPosition } from '@/lib/motion';
import type { Chip } from '@/lib/motion';

// Moves the chips of the mill and the lathe. group = the <g> with one <rect> per chip.
export function drawChips(
  group: SVGGElement | null,
  chips: Chip[],
  tool: { x: number; y: number }, // the chips start here
  time: number,
  visibility: number, // 0 = hidden, because the tool is not cutting
): void {
  chips.forEach((chip, index) => {
    const { x, y, rotation, opacity } = getChipPosition(chip, time);
    const element = group?.children[index];
    const position = `translate(${tool.x + x} ${tool.y + y}) rotate(${rotation})`;
    element?.setAttribute('transform', position);
    element?.setAttribute('opacity', String(opacity * visibility));
  });
}
