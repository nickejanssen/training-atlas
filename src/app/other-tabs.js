/* Another tab saved. This tab reads the store again and forgets its undo steps: they are snapshots of data that is no
   longer what is saved, so an Undo here would write them over the other tab's change. A step taken while the store is
   being read again is dropped too. */
import { S } from './context.js';

export function onOtherTabSaved(reload, redraw) {
  S.undoStack = [];
  if (!reload) return Promise.resolve();
  return reload().then(function () { S.undoStack = []; redraw(); });
}
