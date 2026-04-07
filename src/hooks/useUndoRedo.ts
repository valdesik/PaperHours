import { useState, useCallback, useEffect, useRef } from "react";

export interface UndoAction {
  label: string;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
}

export function useUndoRedo(onApply: () => void) {
  const undoStack = useRef<UndoAction[]>([]);
  const redoStack = useRef<UndoAction[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  function updateState() {
    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  }

  const push = useCallback((action: UndoAction) => {
    undoStack.current.push(action);
    redoStack.current = [];
    updateState();
  }, []);

  const undo = useCallback(async () => {
    const action = undoStack.current.pop();
    if (!action) return;
    await action.undo();
    redoStack.current.push(action);
    updateState();
    onApply();
  }, [onApply]);

  const redo = useCallback(async () => {
    const action = redoStack.current.pop();
    if (!action) return;
    await action.redo();
    undoStack.current.push(action);
    updateState();
    onApply();
  }, [onApply]);

  const clear = useCallback(() => {
    undoStack.current = [];
    redoStack.current = [];
    updateState();
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) {
        if (undoStack.current.length > 0) {
          e.preventDefault();
          undo();
        }
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && e.shiftKey) {
        if (redoStack.current.length > 0) {
          e.preventDefault();
          redo();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo]);

  return { push, undo, redo, clear, canUndo, canRedo };
}
