import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { oneDark } from "@codemirror/theme-one-dark";
import { useState } from "react";

interface Props {
  onChange: (code: string) => void;
  defaultValue?: string;
}

const DEFAULT_CODE = `let a = {};
let b = {};
a.ref = b;`;

export default function CodeEditor({ onChange, defaultValue = DEFAULT_CODE }: Props) {
  const [code, setCode] = useState(defaultValue);

  const handleChange = (value: string) => {
    setCode(value);
    onChange(value);
  };

  return (
    <CodeMirror
      value={code}
      height="220px"
      theme={oneDark}
      extensions={[javascript()]}
      onChange={handleChange}
      style={{ borderRadius: 6, overflow: "hidden", fontSize: 13 }}
    />
  );
}