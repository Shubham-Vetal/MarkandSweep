// src/engine/callStack.ts

import type { ExecutionContext } from "./types";


export class CallStack {
  private stack: ExecutionContext[] = [];

  push(context: ExecutionContext) {
    this.stack.push(context);
  }

  pop(): ExecutionContext | undefined {
    return this.stack.pop();
  }

  peek(): ExecutionContext | undefined {
    return this.stack[this.stack.length - 1];
  }

  getStack() {
    return this.stack;
  }

  clear() {
    this.stack = [];
  }
}
