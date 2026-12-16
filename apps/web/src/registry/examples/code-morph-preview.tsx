"use client";

import { CodeMorph } from "@/registry/components/code-morph/code-morph";

const SNIPPETS = [
	`function Counter() {
  const n = useState(0)
  return <b>{n}</b>
}`,
	`function Counter() {
  const [n, setN] = useState(0)
  const inc = () => setN(n + 1)
  return <b onClick={inc}>{n}</b>
}`,
	`function Counter() {
  const { n, inc } = useCount()
  return <b onClick={inc}>{n}</b>
}`,
];

function CodeMorphPreview() {
	return (
		<CodeMorph
			snippets={SNIPPETS}
			language="tsx"
			title="counter.tsx"
			label="Counter component"
			autoPlay
			loopDelay={1400}
			className="w-[19rem] max-w-full sm:w-[21rem]"
		/>
	);
}

export default CodeMorphPreview;
