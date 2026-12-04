// What screen readers hear while a card is moved with the keyboard (3.6).
import { STAGE, type StageKey } from '../stages';

export const instructions =
  'To move a deal, focus its Move button and press Space or Enter to pick it up. ' +
  'Use the arrow keys to move it: up and down within a column, left and right to another column. ' +
  'Press Space or Enter to drop it, or Escape to cancel.';

export const pickedUp = (name: string, stage: StageKey, position: number, of: number) =>
  `Picked up ${name}, in ${STAGE[stage].name}, position ${position} of ${of}.`;

export const over = (name: string, stage: StageKey, position: number, of: number) =>
  `${name} is over ${STAGE[stage].name}, position ${position} of ${of}.`;

export const dropped = (name: string, stage: StageKey) => `Dropped ${name} in ${STAGE[stage].name}.`;

export const cancelled = (name: string, stage: StageKey) =>
  `Moving ${name} was cancelled. It's back in ${STAGE[stage].name}.`;

export const moved = (name: string, stage: StageKey, position: number, of: number) =>
  `Moved ${name} to ${STAGE[stage].name}, position ${position} of ${of}.`;
