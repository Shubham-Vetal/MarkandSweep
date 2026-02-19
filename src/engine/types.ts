export type PrimitiveValue =
  | string
  | number
  | boolean
  | null
  | undefined;

export type RuntimeValue =
  | {
      type: "primitive";
      value: PrimitiveValue;
    }
  | {
      type: "reference";
      refId: string;
    };

// ===============================
// LEXICAL ENVIRONMENT
// ===============================
export interface LexicalEnvironment {
  id: string;
  variables: Map<string, RuntimeValue>;
  outer: LexicalEnvironment | null;
}

// ===============================
// EXECUTION CONTEXT
// ===============================
export interface ExecutionContext {
  id: string;
  type: "global" | "function";
  name: string;
  lexicalEnv: LexicalEnvironment;
}

// ===============================
// HEAP OBJECT
// ===============================
export interface HeapObject {
  id: string;

  // object | function
  type: "object" | "function";

  // object properties
  properties: Map<string, RuntimeValue>;

  // for closures
  closureEnv: LexicalEnvironment | null;

  // for function bodies (AST nodes)
  body?: any[];
}
