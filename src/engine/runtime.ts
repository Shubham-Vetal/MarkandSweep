import { CallStack } from "./callStack";
import { Heap } from "./heap";
import { createExecutionContext } from "./executionContext";
import type { RuntimeValue, LexicalEnvironment } from "./types";
import { useRuntimeStore } from "../store/runtimeStore";

export class Runtime {
  public callStack = new CallStack();
  public heap = new Heap();

  // ================================
  // SYNC STATE TO STORE
  // ================================
  public sync() {
    const stack = this.callStack.getStack();
    const heapObjects = Array.from(this.heap.getAll().values());

    // 🔥 Collect UNIQUE lexical environments
    const envMap = new Map<string, LexicalEnvironment>();

    for (const ctx of stack) {
      let current: LexicalEnvironment | null = ctx.lexicalEnv;

      while (current) {
        if (!envMap.has(current.id)) {
          envMap.set(current.id, current);
        }
        current = current.outer;
      }
    }

    const environments = Array.from(envMap.values());

    const store = useRuntimeStore.getState();

    store.updateCallStack([...stack]);
    store.updateHeap([...heapObjects]);
    store.updateEnvironments([...environments]);
  }

  // ================================
  // INITIALIZATION
  // ================================
  initialize() {
    const globalContext = createExecutionContext(
      "global",
      "Global",
      null
    );

    this.callStack.push(globalContext);

    // 🔥 highlight global frame initially
    useRuntimeStore.getState().highlightFrame(globalContext.id);

    this.sync();
  }

  reset() {
    this.callStack.clear();
    this.heap.clear();

    const store = useRuntimeStore.getState();

    store.clearHighlights();
    store.setCurrentlyExecuting(null);
    store.setCurrentNode(null);
    store.setExecutionQueueLength(0);

    this.sync();
  }

  // ================================
  // ENVIRONMENT HELPERS
  // ================================
  getCurrentEnv(): LexicalEnvironment | null {
    const current = this.callStack.peek();
    return current ? current.lexicalEnv : null;
  }

  resolveVariable(name: string): RuntimeValue | undefined {
    let current = this.getCurrentEnv();

    while (current) {
      if (current.variables.has(name)) {
        return current.variables.get(name);
      }
      current = current.outer;
    }

    return undefined;
  }

  resolveEnvForVariable(
    name: string,
    env: LexicalEnvironment | null
  ): LexicalEnvironment | null {
    let current = env;

    while (current) {
      if (current.variables.has(name)) {
        return current;
      }
      current = current.outer;
    }

    return null;
  }

  // ================================
  // VARIABLE OPERATIONS
  // ================================
  declareVariable(name: string, value: RuntimeValue) {
    const env = this.getCurrentEnv();
    if (!env) return;

    env.variables.set(name, value);
    this.sync();
  }

  assignVariable(name: string, value: RuntimeValue) {
    const env = this.getCurrentEnv();
    if (!env) return;

    const targetEnv = this.resolveEnvForVariable(name, env);

    if (targetEnv) {
      targetEnv.variables.set(name, value);
      this.sync();
    }
  }

  // ================================
  // HEAP ALLOCATION
  // ================================
  allocateObject(
    type: "object" | "function" = "object"
  ): RuntimeValue {

    const obj = this.heap.allocate(type);

    // 🔥 highlight allocation
    const store = useRuntimeStore.getState();
    store.highlightHeap(obj.id);

    this.sync();

    return {
      type: "reference",
      refId: obj.id,
    };
  }
}
