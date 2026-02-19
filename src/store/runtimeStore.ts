import { create } from "zustand";
import type {
  ExecutionContext,
  HeapObject,
  LexicalEnvironment,
} from "../engine/types";

interface RuntimeState {

  // =========================
  // CORE RUNTIME STATE
  // =========================
  callStack: ExecutionContext[];
  heap: HeapObject[];
  environments: LexicalEnvironment[];
  marked: string[];
  unreachable: string[];

  // =========================
  // DEBUGGER STATE
  // =========================
  currentNode: number | null;
  currentFrame: string | null;
  highlightedHeap: string | null;
  currentlyExecuting: string | null;
  executionQueueLength: number;

  // Optional future flag
  stepMode: boolean;

  // =========================
  // UPDATE METHODS
  // =========================
  updateCallStack: (stack: ExecutionContext[]) => void;
  updateHeap: (heap: HeapObject[]) => void;
  updateEnvironments: (envs: LexicalEnvironment[]) => void;
  updateGCState: (marked: string[], unreachable: string[]) => void;

  setCurrentNode: (pos: number | null) => void;
  highlightFrame: (id: string | null) => void;
  highlightHeap: (id: string | null) => void;
  setCurrentlyExecuting: (name: string | null) => void;
  setExecutionQueueLength: (len: number) => void;

  enableStepMode: () => void;
  disableStepMode: () => void;

  clearHighlights: () => void;
  reset: () => void;
}

export const useRuntimeStore = create<RuntimeState>((set) => ({

  // =========================
  // INITIAL STATE
  // =========================
  callStack: [],
  heap: [],
  environments: [],
  marked: [],
  unreachable: [],

  currentNode: null,
  currentFrame: null,
  highlightedHeap: null,
  currentlyExecuting: null,
  executionQueueLength: 0,

  stepMode: false,

  // =========================
  // RUNTIME UPDATES
  // =========================
  updateCallStack: (stack) =>
    set(() => ({ callStack: stack })),

  updateHeap: (heap) =>
    set(() => ({ heap })),

  updateEnvironments: (envs) =>
    set(() => ({ environments: envs })),

  updateGCState: (marked, unreachable) =>
    set(() => ({
      marked,
      unreachable,
    })),

  // =========================
  // DEBUGGER UPDATES
  // =========================
  setCurrentNode: (pos) =>
    set(() => ({ currentNode: pos })),

  highlightFrame: (id) =>
    set(() => ({ currentFrame: id })),

  highlightHeap: (id) =>
    set(() => ({ highlightedHeap: id })),

  setCurrentlyExecuting: (name) =>
    set(() => ({ currentlyExecuting: name })),

  setExecutionQueueLength: (len) =>
    set(() => ({
      executionQueueLength: Math.max(0, len),
    })),

  enableStepMode: () =>
    set(() => ({ stepMode: true })),

  disableStepMode: () =>
    set(() => ({ stepMode: false })),

  clearHighlights: () =>
    set(() => ({
      currentNode: null,
      currentFrame: null,
      highlightedHeap: null,
      currentlyExecuting: null,
    })),

  // =========================
  // FULL RESET
  // =========================
  reset: () =>
    set(() => ({
      callStack: [],
      heap: [],
      environments: [],
      marked: [],
      unreachable: [],

      currentNode: null,
      currentFrame: null,
      highlightedHeap: null,
      currentlyExecuting: null,
      executionQueueLength: 0,
      stepMode: false,
    })),
}));
