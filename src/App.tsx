import { useEffect, useRef, useState } from "react";
import React from "react";
import { Runtime } from "./engine/runtime";
import { useRuntimeStore } from "./store/runtimeStore";
import { motion, AnimatePresence } from "framer-motion";
import CodeEditor from "./components/CodeEditor";
import { Interpreter } from "./engine/interpreter";
import { GarbageCollector } from "./engine/gc";

// ─── design tokens ────────────────────────────────────────────────────────────
const C = {
  bg: "#0f1117",
  surface: "#181c26",
  surfaceAlt: "#1e2435",
  border: "#272d3d",
  accent: "#4f8ef7",
  accentSoft: "rgba(79,142,247,0.12)",
  green: "#3ecf8e",
  greenSoft: "rgba(62,207,142,0.12)",
  amber: "#f5a623",
  amberSoft: "rgba(245,166,35,0.15)",
  red: "#f76b6b",
  redSoft: "rgba(247,107,107,0.12)",
  muted: "#5a6278",
  text: "#dce3f0",
  textDim: "#8891a8",
};

// ─── primitives ───────────────────────────────────────────────────────────────
const Badge = ({
  children,
  color = C.accent,
  bg,
}: {
  children: React.ReactNode;
  color?: string;
  bg?: string;
}) => (
  <span
    style={{
      display: "inline-block",
      padding: "1px 7px",
      borderRadius: 4,
      fontSize: 11,
      fontFamily: "monospace",
      fontWeight: 600,
      color,
      background: bg ?? `${color}1a`,
      border: `1px solid ${color}33`,
    }}
  >
    {children}
  </span>
);

const Pill = ({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 8,
      padding: "5px 10px",
      borderRadius: 6,
      background: C.surfaceAlt,
      border: `1px solid ${C.border}`,
      fontSize: 12,
    }}
  >
    <span style={{ color: C.textDim }}>{label}</span>
    <span
      style={{
        color: C.text,
        fontFamily: "monospace",
        fontWeight: 600,
        maxWidth: 200,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      }}
    >
      {value ?? "—"}
    </span>
  </div>
);

const SectionTitle = ({
  children,
  count,
}: {
  children: React.ReactNode;
  count?: number;
}) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 10,
    }}
  >
    <span
      style={{
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: "0.1em",
        textTransform: "uppercase",
        color: C.textDim,
      }}
    >
      {children}
    </span>
    {count !== undefined && (
      <Badge color={C.muted} bg={C.surfaceAlt}>
        {count}
      </Badge>
    )}
  </div>
);

const Empty = ({ label }: { label: string }) => (
  <div
    style={{
      textAlign: "center",
      padding: "18px 0",
      fontSize: 12,
      color: C.muted,
      fontStyle: "italic",
    }}
  >
    {label}
  </div>
);

const ScrollList = ({
  children,
  maxHeight = 280,
}: {
  children: React.ReactNode;
  maxHeight?: number;
}) => (
  <div
    style={{
      maxHeight,
      overflowY: "auto",
      paddingRight: 2,
      scrollbarWidth: "thin",
      scrollbarColor: `${C.border} transparent`,
    }}
  >
    {children}
  </div>
);

const Panel = ({
  title,
  count,
  children,
  style = {},
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}) => (
  <div
    style={{
      background: C.surface,
      border: `1px solid ${C.border}`,
      borderRadius: 10,
      padding: "14px 16px",
      overflow: "hidden",
      ...style,
    }}
  >
    <SectionTitle count={count}>{title}</SectionTitle>
    {children}
  </div>
);

// ─── control button ───────────────────────────────────────────────────────────
const CtrlBtn = ({
  onClick,
  icon,
  label,
  sublabel,
  color = C.accent,
  disabled = false,
  loading = false,
}: {
  onClick: () => void;
  icon: string;
  label: string;
  sublabel?: string;
  color?: string;
  disabled?: boolean;
  loading?: boolean;
}) => {
  const [hov, setHov] = useState(false);
  const isDisabled = disabled || loading;
  return (
    <button
      onClick={onClick}
      disabled={isDisabled}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        padding: "10px 14px",
        borderRadius: 8,
        border: `1px solid ${hov && !isDisabled ? color + "66" : C.border}`,
        background: loading
          ? `${color}20`
          : hov && !isDisabled
          ? `${color}14`
          : C.surfaceAlt,
        cursor: isDisabled ? "not-allowed" : "pointer",
        opacity: isDisabled && !loading ? 0.4 : 1,
        transition: "all 0.15s",
        minWidth: 74,
        outline: "none",
      }}
    >
      <span style={{ fontSize: 18 }}>{loading ? "⏳" : icon}</span>
      <span
        style={{
          fontSize: 12,
          fontWeight: 700,
          color: loading ? color : hov && !isDisabled ? color : C.text,
        }}
      >
        {loading ? "Running…" : label}
      </span>
      {sublabel && !loading && (
        <span style={{ fontSize: 10, color: C.muted, lineHeight: 1 }}>
          {sublabel}
        </span>
      )}
    </button>
  );
};

// ─── GC phase status bar ──────────────────────────────────────────────────────
const GCPhaseBar = ({ phase }: { phase: "idle" | "marked" | "swept" }) => {
  if (phase === "idle") return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "6px 12px",
        borderRadius: 7,
        background: phase === "marked" ? C.amberSoft : C.redSoft,
        border: `1px solid ${phase === "marked" ? C.amber + "55" : C.red + "55"}`,
        fontSize: 12,
        marginBottom: 10,
      }}
    >
      <span style={{ fontSize: 14 }}>{phase === "marked" ? "🔍" : "🧹"}</span>
      <span
        style={{
          color: phase === "marked" ? C.amber : C.red,
          fontWeight: 600,
        }}
      >
        {phase === "marked"
          ? "Mark complete — live objects highlighted in green"
          : "Sweep complete — unreachable objects marked in red"}
      </span>
    </motion.div>
  );
};

// ─── call stack frame ─────────────────────────────────────────────────────────
const StackFrame = ({ ctx, isTop }: { ctx: any; isTop: boolean }) => (
  <motion.div
    initial={{ opacity: 0, y: -6 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -6 }}
    style={{
      border: `1px solid ${isTop ? C.accent + "66" : C.border}`,
      borderRadius: 7,
      padding: "8px 10px",
      marginBottom: 6,
      background: isTop ? C.accentSoft : C.surfaceAlt,
      fontSize: 12,
    }}
  >
    <div
      style={{
        fontWeight: 700,
        color: isTop ? C.accent : C.text,
        marginBottom: 5,
        display: "flex",
        alignItems: "center",
        gap: 6,
      }}
    >
      {isTop && <span style={{ fontSize: 9, color: C.accent }}>▶ ACTIVE</span>}
      {ctx.name}
    </div>
    {(Array.from(ctx.lexicalEnv.variables.entries()) as [string, any][]).map(
      ([k, v]) => (
        <div
          key={k}
          style={{
            display: "flex",
            gap: 6,
            padding: "2px 0",
            color: C.textDim,
            fontFamily: "monospace",
          }}
        >
          <span style={{ color: C.text, minWidth: 60 }}>{k}</span>
          <span style={{ color: C.muted }}>→</span>
          <span style={{ color: v.type === "reference" ? C.amber : C.green }}>
            {v.type === "reference" ? v.refId : String(v.value)}
          </span>
        </div>
      )
    )}
    {ctx.lexicalEnv.variables.size === 0 && (
      <span style={{ fontSize: 11, color: C.muted, fontStyle: "italic" }}>
        no bindings
      </span>
    )}
  </motion.div>
);

// ─── heap object ──────────────────────────────────────────────────────────────
const HeapObj = ({
  obj,
  isMarked,
  isUnreachable,
}: {
  obj: any;
  isMarked: boolean;
  isUnreachable: boolean;
}) => {
  const borderColor = isUnreachable ? C.red : isMarked ? C.green : C.border;
  const bg = isUnreachable ? C.redSoft : isMarked ? C.greenSoft : C.surfaceAlt;

  return (
    <motion.div
      layout
      key={obj.id}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.3 } }}
      transition={{ duration: 0.3 }}
      style={{
        border: `1px solid ${borderColor}`,
        borderRadius: 7,
        padding: "7px 10px",
        marginBottom: 6,
        background: bg,
        fontSize: 12,
        transition: "background 0.35s ease, border-color 0.35s ease",
      }}
    >
      <div
        style={{
          fontFamily: "monospace",
          fontWeight: 700,
          color: isUnreachable ? C.red : isMarked ? C.green : C.accent,
          marginBottom: 3,
          display: "flex",
          alignItems: "center",
          gap: 6,
          transition: "color 0.35s ease",
        }}
      >
        {obj.id}
        <AnimatePresence mode="wait">
          {isUnreachable ? (
            <motion.span
              key="unreachable"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.2 }}
            >
              <Badge color={C.red}>unreachable</Badge>
            </motion.span>
          ) : isMarked ? (
            <motion.span
              key="reachable"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.2 }}
            >
              <Badge color={C.green}>reachable</Badge>
            </motion.span>
          ) : null}
        </AnimatePresence>
      </div>
      {obj.properties &&
        (Array.from(obj.properties.entries()) as [string, any][]).map(
          ([k, v]) => (
            <div
              key={k}
              style={{
                display: "flex",
                gap: 6,
                color: C.textDim,
                fontFamily: "monospace",
                fontSize: 11,
              }}
            >
              <span style={{ color: C.text, minWidth: 50 }}>{k}</span>
              <span style={{ color: C.muted }}>:</span>
              <span style={{ color: C.textDim }}>{String(v)}</span>
            </div>
          )
        )}
    </motion.div>
  );
};

// ─── env card ─────────────────────────────────────────────────────────────────
const EnvCard = ({ env }: { env: any }) => (
  <div
    style={{
      border: `1px solid ${C.border}`,
      borderRadius: 7,
      padding: "8px 10px",
      marginBottom: 6,
      background: C.surfaceAlt,
      fontSize: 12,
    }}
  >
    <div
      style={{
        fontFamily: "monospace",
        fontWeight: 700,
        color: C.accent,
        marginBottom: env.outer || env.variables.size ? 5 : 0,
      }}
    >
      {env.id}
    </div>
    {env.outer && (
      <div
        style={{
          fontSize: 11,
          color: C.muted,
          marginBottom: 4,
          fontFamily: "monospace",
        }}
      >
        outer → <span style={{ color: C.textDim }}>{env.outer.id}</span>
      </div>
    )}
    {(Array.from(env.variables.entries()) as [string, any][]).map(([k, v]) => (
      <div
        key={k}
        style={{
          display: "flex",
          gap: 6,
          color: C.textDim,
          fontFamily: "monospace",
          padding: "1px 0",
        }}
      >
        <span style={{ color: C.text, minWidth: 60 }}>{k}</span>
        <span style={{ color: C.muted }}>→</span>
        <span style={{ color: v.type === "reference" ? C.amber : C.green }}>
          {v.type === "reference" ? v.refId : String(v.value)}
        </span>
      </div>
    ))}
  </div>
);

// ─── App ──────────────────────────────────────────────────────────────────────
function App() {
  const runtimeRef = useRef<Runtime | null>(null);
  const interpreterRef = useRef<Interpreter | null>(null);
  const [code, setCode] = useState("");
  const [prepared, setPrepared] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [gcPhase, setGcPhase] = useState<"idle" | "marked" | "swept">("idle");
  // store marked list so sweep can reuse without re-running mark
  const markedRef = useRef<string[]>([]);

  const {
    callStack,
    heap,
    environments,
    marked,
    unreachable,
    currentlyExecuting,
    executionQueueLength,
    updateGCState,
    reset: resetStore,
  } = useRuntimeStore();

  // inject global reset styles so app fills full viewport
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
      html, body, #root { width: 100%; height: 100%; }
      body { overflow-x: hidden; }
    `;
    document.head.appendChild(style);
    return () => { document.head.removeChild(style); };
  }, []);

  useEffect(() => {
    runtimeRef.current = new Runtime();
    runtimeRef.current.initialize();
  }, []);

  const handlePrepare = () => {
    if (!runtimeRef.current) return;
    resetStore();
    runtimeRef.current.reset();
    runtimeRef.current.initialize();
    const interpreter = new Interpreter(runtimeRef.current);
    interpreter.prepare(code);
    interpreterRef.current = interpreter;
    setPrepared(true);
    setGcPhase("idle");
    markedRef.current = [];
  };

  const handleStep = () => {
    interpreterRef.current?.step();
  };

  // FIX: runAll is async — track loading state so UI stays responsive
  const handleRunAll = async () => {
    if (!interpreterRef.current || isRunning) return;
    setIsRunning(true);
    await interpreterRef.current.runAll(250);
    setIsRunning(false);
  };

  // FIX: mark stores result and shows visual changes before sweep is allowed
  const handleMark = () => {
    if (!runtimeRef.current) return;
    const gc = new GarbageCollector(runtimeRef.current);
    const markedList = gc.markPhase();
    markedRef.current = markedList;
    updateGCState(markedList, []);
    setGcPhase("marked");
  };

  // FIX: sweep is gated behind mark, reuses stored marked list
  const handleSweep = () => {
    if (!runtimeRef.current) return;
    if (gcPhase !== "marked") {
      alert("Run Mark first to identify live objects, then Sweep to remove dead ones.");
      return;
    }
    const gc = new GarbageCollector(runtimeRef.current);
    const unreachableList = gc.sweepPhase();
    updateGCState(markedRef.current, unreachableList);
    setGcPhase("swept");
    if (unreachableList.length === 0) {
      alert("No unreachable objects — heap is fully reachable.");
    }
  };

  const markedSet = new Set(marked);
  const unreachableSet = new Set(unreachable);

  return (
    <div
      style={{
        width: "100vw",
        minHeight: "100vh",
        background: C.bg,
        color: C.text,
        fontFamily:
          "'Berkeley Mono', 'Fira Code', 'Cascadia Code', ui-monospace, monospace",
        fontSize: 13,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* ── header ── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 24px",
          borderBottom: `1px solid ${C.border}`,
          background: C.surface,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              width: 30,
              height: 30,
              background: C.accent,
              borderRadius: 7,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
              flexShrink: 0,
            }}
          >
            ⚙
          </span>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, color: C.text }}>
              JS Runtime Visualizer
            </div>
            <div style={{ fontSize: 11, color: C.muted }}>
              Step through execution · Inspect memory · Simulate GC
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Pill label="Queue" value={executionQueueLength} />
          <Pill label="Executing" value={currentlyExecuting} />
        </div>
      </div>

      {/* ── main layout ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 360px",
          gap: 16,
          padding: 16,
          flex: 1,
          minHeight: 0,
          width: "100%",
        }}
      >
        {/* left: editor + controls */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
          <Panel title="Source Code" style={{ flex: 1, minHeight: 280 }}>
            <CodeEditor onChange={(c) => setCode(c)} />
          </Panel>

          <Panel title="Controls">
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    color: C.muted,
                    marginBottom: 8,
                  }}
                >
                  Execution
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <CtrlBtn
                    onClick={handlePrepare}
                    icon="📋"
                    label="Prepare"
                    sublabel="Parse & load code"
                  />
                  <CtrlBtn
                    onClick={handleStep}
                    icon="⏭"
                    label="Step"
                    sublabel="Run one instruction"
                    disabled={!prepared || isRunning}
                  />
                  <CtrlBtn
                    onClick={handleRunAll}
                    icon="⏩"
                    label="Run All"
                    sublabel="Execute to end"
                    color={C.green}
                    disabled={!prepared}
                    loading={isRunning}
                  />
                </div>
              </div>

              <div style={{ height: 1, background: C.border }} />

              <div>
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    color: C.muted,
                    marginBottom: 8,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  Garbage Collector
                  <span
                    style={{
                      fontWeight: 400,
                      textTransform: "none",
                      fontSize: 10,
                      color: C.muted,
                    }}
                  >
                    — Mark first, then Sweep
                  </span>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <CtrlBtn
                    onClick={handleMark}
                    icon="🔍"
                    label="Mark"
                    sublabel="Highlight live objects"
                    color={C.amber}
                    disabled={!prepared || isRunning}
                  />
                  <CtrlBtn
                    onClick={handleSweep}
                    icon="🧹"
                    label="Sweep"
                    sublabel="Remove dead objects"
                    color={C.red}
                    disabled={!prepared || isRunning || gcPhase !== "marked"}
                  />
                </div>
              </div>
            </div>
          </Panel>
        </div>

        {/* right: memory panels */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            minHeight: 0,
            minWidth: 0,
          }}
        >
          <Panel title="Call Stack" count={callStack.length}>
            <ScrollList maxHeight={200}>
              <AnimatePresence>
                {callStack.length === 0 ? (
                  <Empty label="Stack is empty" />
                ) : (
                  [...callStack].reverse().map((ctx, i) => (
                    <StackFrame key={ctx.name + i} ctx={ctx} isTop={i === 0} />
                  ))
                )}
              </AnimatePresence>
            </ScrollList>
          </Panel>

          <Panel title="Heap" count={heap.length}>
            <AnimatePresence>
              {gcPhase !== "idle" && <GCPhaseBar key={gcPhase} phase={gcPhase} />}
            </AnimatePresence>
            <ScrollList maxHeight={200}>
              <AnimatePresence>
                {heap.length === 0 ? (
                  <Empty label="Heap is empty" />
                ) : (
                  heap.map((obj) => (
                    <HeapObj
                      key={obj.id}
                      obj={obj}
                      isMarked={markedSet.has(obj.id)}
                      isUnreachable={unreachableSet.has(obj.id)}
                    />
                  ))
                )}
              </AnimatePresence>
            </ScrollList>
            {(marked.length > 0 || unreachable.length > 0) && (
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  marginTop: 8,
                  paddingTop: 8,
                  borderTop: `1px solid ${C.border}`,
                }}
              >
                <Badge color={C.green}>{marked.length} reachable</Badge>
                <Badge color={C.red}>{unreachable.length} unreachable</Badge>
              </div>
            )}
          </Panel>

          <Panel
            title="Environments"
            count={environments.length}
            style={{ flex: 1 }}
          >
            <ScrollList maxHeight={260}>
              {environments.length === 0 ? (
                <Empty label="No environments" />
              ) : (
                environments.map((env) => <EnvCard key={env.id} env={env} />)
              )}
            </ScrollList>
          </Panel>
        </div>
      </div>
    </div>
  );
}

export default App;