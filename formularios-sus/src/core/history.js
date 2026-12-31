// Desfazer/refazer em memória, por aba. Digitação contínua no mesmo campo vira uma entrada só.

const GROUP_MS = 700;
const LIMIT = 500;

export function createHistory() {
  const undo = [];
  const redo = [];
  let lastKey = null;
  let lastTime = 0;
  return {
    /** Registra o estado ANTERIOR a uma alteração. */
    record(snapshot, key, now = Date.now()) {
      if (key && key === lastKey && now - lastTime < GROUP_MS) {
        lastTime = now;
        return;
      }
      undo.push(snapshot);
      if (undo.length > LIMIT) undo.shift();
      redo.length = 0;
      lastKey = key;
      lastTime = now;
    },
    undo(current) {
      if (!undo.length) return null;
      redo.push(current);
      lastKey = null;
      return undo.pop();
    },
    redo(current) {
      if (!redo.length) return null;
      undo.push(current);
      lastKey = null;
      return redo.pop();
    },
    breakGroup() { lastKey = null; },
    get canUndo() { return undo.length > 0; },
    get canRedo() { return redo.length > 0; },
  };
}
