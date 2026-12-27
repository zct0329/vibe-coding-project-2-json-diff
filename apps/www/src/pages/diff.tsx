import { useState } from "react";
import Head from "next/head";
import Link from "next/link";
import styles from "../features/diff/Diff.module.css";
import { compareInputs } from "../features/diff/model";
import type { Comparison, DiffNode, JSONValue } from "../features/diff/model";

const example = [
  { user: { name: "Lin", age: 24, active: true }, tags: ["web"] },
  { user: { name: "Lin", age: 25, role: "editor" }, tags: ["web"] },
].map(value => JSON.stringify(value, null, 2));

const initial: Comparison = {
  result: null,
  beforeInvalid: false,
  afterInvalid: false,
  tooLarge: false,
  stale: false,
};

const labels = { added: "Added", removed: "Removed", changed: "Changed", unchanged: "Unchanged" };

function preview(value: JSONValue | undefined) {
  if (value === undefined) return "—";
  if (Array.isArray(value)) return `Array (${value.length})`;
  if (value !== null && typeof value === "object") return `Object (${Object.keys(value).length})`;
  return JSON.stringify(value);
}

function visibleRows(root: DiffNode, changesOnly: boolean) {
  const stack = [{ node: root, depth: 0 }];
  const rows: typeof stack = [];
  while (stack.length) {
    const row = stack.pop()!;
    if (changesOnly && row.node.status === "unchanged" && !row.node.hasDiffDescendant) continue;
    rows.push(row);
    for (let i = row.node.children.length - 1; i >= 0; i--) {
      stack.push({ node: row.node.children[i], depth: row.depth + 1 });
    }
  }
  return rows;
}

export default function DiffPage() {
  const [inputs, setInputs] = useState(example);
  const [comparison, setComparison] = useState(initial);
  const [changesOnly, setChangesOnly] = useState(false);
  const { result, stale, tooLarge, beforeInvalid, afterInvalid } = comparison;
  const rows = result?.root ? visibleRows(result.root, changesOnly) : [];

  return (
    <main className={styles.page}>
      <Head>
        <title>JSON Diff | JSON Crack</title>
      </Head>
      <header className={styles.header}>
        <Link href="/editor">← JSON Crack Editor</Link>
        <h1>JSON Diff</h1>
      </header>
      <form
        onSubmit={event => {
          event.preventDefault();
          setComparison(compareInputs(inputs[0], inputs[1], result));
        }}
      >
        <div className={styles.inputs}>
          {["Before", "After"].map((label, index) => {
            const invalid = index === 0 ? beforeInvalid : afterInvalid;
            return (
              <div key={label}>
                <label htmlFor={`json-${index}`}>{label}</label>
                <textarea
                  id={`json-${index}`}
                  value={inputs[index]}
                  aria-invalid={invalid}
                  aria-describedby={invalid ? `invalid-${index}` : undefined}
                  spellCheck={false}
                  onChange={event => {
                    const value = event.target.value;
                    setInputs(current =>
                      current.map((text, side) => (side === index ? value : text))
                    );
                  }}
                />
                {invalid && (
                  <p id={`invalid-${index}`} role="alert" className={styles.error}>
                    {label} contains invalid JSON.
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <div className={styles.actions}>
          <button className={styles.primary} type="submit">
            Compare
          </button>
          <button
            type="button"
            onClick={() => {
              setInputs(example);
              setComparison(compareInputs(example[0], example[1], result));
            }}
          >
            Load example
          </button>
        </div>
      </form>
      <section className={styles.results} aria-labelledby="diff-results">
        <div className={styles.resultHeader}>
          <h2 id="diff-results">Comparison</h2>
          <label>
            <input
              type="checkbox"
              checked={changesOnly}
              onChange={event => setChangesOnly(event.target.checked)}
            />
            Changes only
          </label>
        </div>
        <div aria-live="polite">
          {tooLarge && (
            <p role="alert" className={styles.error}>
              The merged result exceeds 2,000 nodes.
            </p>
          )}
          {stale && <p className={styles.notice}>Showing the last successful comparison.</p>}
          <p className={styles.summary}>
            {result
              ? `${result.differences} ${result.differences === 1 ? "difference" : "differences"} · ${result.nodeCount} nodes`
              : "Compare two JSON values to see their differences."}
          </p>
        </div>
        {rows.length > 0 && (
          <ul className={styles.tree} aria-label="Merged JSON nodes">
            {rows.map(({ node, depth }) => (
              <li
                key={node.path}
                data-path={node.path}
                data-status={node.status}
                className={styles.row}
                style={{ marginInlineStart: `${Math.min(depth, 6) * 12}px` }}
              >
                <div className={styles.node}>
                  <strong>{node.path ? JSON.stringify(node.key) : "$"}</strong>
                  <span className={styles.badge}>{labels[node.status]}</span>
                </div>
                <code className={styles.path}>{node.path || "$"}</code>
                <div className={styles.values}>
                  <code>
                    <span>Before</span> {preview(node.before)}
                  </code>
                  <code>
                    <span>After</span> {preview(node.after)}
                  </code>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
