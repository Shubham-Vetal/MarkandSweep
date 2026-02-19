// src/engine/gc.ts

import type { Runtime } from "./runtime";
import type { LexicalEnvironment, RuntimeValue } from "./types";

export class GarbageCollector {
  private runtime: Runtime;

  private markedObjects: Set<string> = new Set();
  private markedEnvs: Set<string> = new Set();

  constructor(runtime: Runtime) {
    this.runtime = runtime;
  }

  markPhase(): string[] {
    this.markedObjects.clear();
    this.markedEnvs.clear();

    const traversalOrder: string[] = [];

    // 🔥 Root 1: Active Execution Contexts
    const stack = this.runtime.callStack.getStack();

    for (const ctx of stack) {
      this.markEnvironment(ctx.lexicalEnv, traversalOrder);
    }

    return traversalOrder;
  }

sweepPhase(): string[] {
  const unreachable: string[] = [];

  for (const [id] of this.runtime.heap.getAll()) {
    if (!this.markedObjects.has(id)) {
      unreachable.push(id);
    }
  }

  if (unreachable.length === 0) {
    console.log("GC: No unreachable objects.");
  }

  for (const id of unreachable) {
    this.runtime.heap.delete(id);
  }

  this.runtime.sync();

  this.markedObjects.clear();
  this.markedEnvs.clear();

  return unreachable;
}


  // 🔥 Mark Lexical Environment
  private markEnvironment(
    env: LexicalEnvironment | null,
    order: string[]
  ) {
    if (!env) return;
    if (this.markedEnvs.has(env.id)) return;

    this.markedEnvs.add(env.id);

    // Mark variables inside environment
    for (const value of env.variables.values()) {
      this.markValue(value, order);
    }

    // Traverse outer environment
    this.markEnvironment(env.outer, order);
  }

  // 🔥 Mark RuntimeValue
  private markValue(value: RuntimeValue, order: string[]) {
    if (value.type !== "reference") return;

    this.markObject(value.refId, order);
  }

  // 🔥 Mark Heap Object
  private markObject(objId: string, order: string[]) {
    if (this.markedObjects.has(objId)) return;

    const heapObj = this.runtime.heap.get(objId);
    if (!heapObj) return;

    this.markedObjects.add(objId);
    order.push(objId);

    // Mark object properties
    for (const propValue of heapObj.properties.values()) {
      this.markValue(propValue, order);
    }

    // 🔥 If function, mark closure environment
    if (heapObj.type === "function" && heapObj.closureEnv) {
      this.markEnvironment(heapObj.closureEnv, order);
    }
  }
}
