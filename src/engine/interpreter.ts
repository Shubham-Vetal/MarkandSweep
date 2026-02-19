import { parse } from "@babel/parser";
import type { Runtime } from "./runtime";
import type { RuntimeValue } from "./types";
import { useRuntimeStore } from "../store/runtimeStore";

type StepAction = () => void;

export class Interpreter {
  private runtime: Runtime;
  private steps: StepAction[] = [];
  private ast: any;

  constructor(runtime: Runtime) {
    this.runtime = runtime;
  }

  // ===============================
  // PUBLIC API
  // ===============================

  prepare(code: string) {
    this.steps = [];

    this.ast = parse(code, {
      sourceType: "script",
      errorRecovery: true,
    });

    for (const node of this.ast.program.body) {
      this.buildSteps(node);
    }

    useRuntimeStore.getState().setExecutionQueueLength(this.steps.length);
  }

  step() {
    if (this.steps.length === 0) return;

    const action = this.steps.shift();
    action?.();

    useRuntimeStore.getState().setExecutionQueueLength(this.steps.length);
  }

  async runAll(delay = 300) {
  while (this.steps.length > 0) {
    this.step();
    await new Promise(res => setTimeout(res, delay));
  }
}


  // ===============================
  // STEP BUILDER
  // ===============================

  private buildSteps(node: any) {
    switch (node.type) {

      // -------------------------
      // VARIABLE DECLARATION
      // -------------------------

      case "VariableDeclaration":
        for (const decl of node.declarations) {
          const varName = decl.id.name;

          // STEP 1 — Declare variable (undefined)
          this.steps.push(() => {
            this.highlightNode(node);
            this.runtime.declareVariable(varName, {
              type: "primitive",
              value: undefined,
            });
          });

          // STEP 2 — Evaluate initializer (if exists)
          if (decl.init) {
            this.steps.push(() => {
              const value = this.evaluateExpression(decl.init);
              if (value) {
                this.runtime.assignVariable(varName, value);
              }
            });
          }
        }
        break;

      // -------------------------
      // FUNCTION DECLARATION (HOIST)
      // -------------------------

      case "FunctionDeclaration":
        this.steps.push(() => {
          this.highlightNode(node);
          this.handleFunctionDeclaration(node);
        });
        break;

      // -------------------------
      case "ExpressionStatement":
        this.buildSteps(node.expression);
        break;

      // -------------------------
      case "AssignmentExpression":
        this.steps.push(() => {
          this.highlightNode(node);
          this.handleAssignment(node);
        });
        break;

      // -------------------------
      case "CallExpression":
        this.buildCallSteps(node);
        break;
    }
  }

  // ===============================
  // FUNCTION CALL STEPS
  // ===============================

 private buildCallSteps(node: any) {
  if (node.callee.type !== "Identifier") return;

  const fnName = node.callee.name;

  // STEP 1 — PUSH FRAME
  this.steps.push(() => {
    this.highlightNode(node);
    this.setCurrentlyExecuting(fnName);

    const fnValue = this.runtime.resolveVariable(fnName);
    if (!fnValue || fnValue.type !== "reference") return;

    const heapObj = this.runtime.heap.get(fnValue.refId);
    if (!heapObj || heapObj.type !== "function") return;

    const newCtx = {
      id: `ctx_fn_${Date.now()}`,
      type: "function" as const,
      name: fnName,
      lexicalEnv: {
        id: `env_fn_${Date.now()}`,
        variables: new Map(),
        outer: heapObj.closureEnv || null,
      },
    };

    this.runtime.callStack.push(newCtx);
    this.runtime.sync();
    useRuntimeStore.getState().highlightFrame(newCtx.id);
  });

  // STEP 2 — EXECUTE FUNCTION BODY (DEFERRED)
  this.steps.push(() => {
    const fnValue = this.runtime.resolveVariable(fnName);
    if (!fnValue || fnValue.type !== "reference") return;

    const heapObj = this.runtime.heap.get(fnValue.refId);
    if (!heapObj) return;

    // dynamically insert body steps
    const bodySteps: StepAction[] = [];

    for (const stmt of heapObj.body || []) {
      if (stmt.type === "FunctionDeclaration") {
        bodySteps.push(() => this.handleFunctionDeclaration(stmt));
      } else {
        this.buildSteps(stmt);
      }
    }
  });

  // STEP 3 — RETURN VISUAL
  this.steps.push(() => {
    useRuntimeStore.getState().setCurrentlyExecuting("return");
  });

  // STEP 4 — POP FRAME
  this.steps.push(() => {
    this.runtime.callStack.pop();
    this.runtime.sync();
    this.setCurrentlyExecuting(null);
  });
}

  // ===============================
  // HELPERS
  // ===============================

  private handleFunctionDeclaration(node: any) {
    const functionName = node.id.name;

    const ref = this.runtime.allocateObject("function");
    if (ref.type !== "reference") return;

    const heapObj = this.runtime.heap.get(ref.refId);
    if (!heapObj) return;

    heapObj.body = node.body.body;
    heapObj.closureEnv = this.runtime.getCurrentEnv();

    this.runtime.declareVariable(functionName, ref);
    useRuntimeStore.getState().highlightHeap(ref.refId);
  }

  private evaluateExpression(node: any): RuntimeValue | undefined {
    if (!node) return;

    switch (node.type) {

      case "ObjectExpression":
        const ref = this.runtime.allocateObject("object");
        if (ref.type === "reference") {
          useRuntimeStore.getState().highlightHeap(ref.refId);
        }
        return ref;

      case "NumericLiteral":
        return { type: "primitive", value: node.value };

      case "StringLiteral":
        return { type: "primitive", value: node.value };

      case "BooleanLiteral":
        return { type: "primitive", value: node.value };

      case "NullLiteral":
        return { type: "primitive", value: null };

      case "Identifier":
        return this.runtime.resolveVariable(node.name);
    }
  }

  private handleAssignment(node: any) {
    const left = node.left;
    const rightValue = this.evaluateExpression(node.right);
    if (!rightValue) return;

    if (left.type === "Identifier") {
      this.runtime.assignVariable(left.name, rightValue);
    }

    else if (
      left.type === "MemberExpression" &&
      left.object.type === "Identifier" &&
      left.property.type === "Identifier"
    ) {
      const objValue = this.runtime.resolveVariable(left.object.name);

      if (objValue?.type === "reference") {
        const heapObj = this.runtime.heap.get(objValue.refId);
        heapObj?.properties.set(left.property.name, rightValue);
      }
    }
  }

  private highlightNode(node: any) {
    useRuntimeStore.getState().setCurrentNode(node.start);
  }

  private setCurrentlyExecuting(name: string | null) {
    useRuntimeStore.getState().setCurrentlyExecuting(name);
  }
}
