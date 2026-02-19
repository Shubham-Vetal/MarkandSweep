import type { ExecutionContext, LexicalEnvironment } from "./types";

let contextCounter = 0;
let envCounter = 0;

export function createLexicalEnvironment(
  outer: LexicalEnvironment | null
): LexicalEnvironment {
  return {
    id: `env_${envCounter++}`,
    variables: new Map(),
    outer,
  };
}

export function createExecutionContext(
  type: "global" | "function",
  name: string,
  outerEnv: LexicalEnvironment | null
): ExecutionContext {
  const lexicalEnv = createLexicalEnvironment(outerEnv);

  return {
    id: `ctx_${contextCounter++}`,
    type,
    name,
    lexicalEnv,
  };
}
