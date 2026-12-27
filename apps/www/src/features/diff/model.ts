export type JSONValue =
  | null
  | boolean
  | number
  | string
  | JSONValue[]
  | { [key: string]: JSONValue };
type Value = JSONValue | undefined;
type Status = "added" | "removed" | "changed" | "unchanged";

export type DiffNode = {
  key: string;
  path: string;
  status: Status;
  hasDiffDescendant: boolean;
  before: Value;
  after: Value;
  children: DiffNode[];
};

type DiffResult = {
  root: DiffNode | null;
  differences: number;
  nodeCount: number;
};
const LIMIT_REACHED = Symbol("Diff node limit reached");

function kind(value: Value) {
  if (Array.isArray(value)) return "array";
  if (value != null && typeof value === "object") return "object";
  return typeof value;
}

function child(parent: Value, key: string): Value {
  if (parent == null || typeof parent !== "object" || !Object.hasOwn(parent, key)) {
    return undefined;
  }
  return (parent as Record<string, JSONValue>)[key] ?? undefined;
}

function keys(value: Value) {
  return value != null && typeof value === "object" ? Object.keys(value) : [];
}

function statusOf(before: Value, after: Value): Status {
  if (before === undefined) return "added";
  if (after === undefined) return "removed";
  if (kind(before) !== kind(after)) return "changed";
  return typeof before === "object" || before === after ? "unchanged" : "changed";
}

function pointerSegment(key: string) {
  return key.replaceAll("~", "~0").replaceAll("/", "~1");
}

export function compare(before: JSONValue, after: JSONValue, limit = 2000): DiffResult | null {
  let differences = 0;
  let nodeCount = 0;

  function visit(
    left: Value,
    right: Value,
    key: string,
    path: string,
    count: boolean
  ): DiffNode | null {
    if (left === undefined && right === undefined) return null;
    if (++nodeCount > limit) throw LIMIT_REACHED;

    const status = statusOf(left, right);
    if (count && status !== "unchanged") differences++;
    const childKeys = new Set([...keys(left), ...keys(right)]);
    const children: DiffNode[] = [];
    for (const name of childKeys) {
      const descendant = visit(
        child(left, name),
        child(right, name),
        name,
        path + "/" + pointerSegment(name),
        count && status === "unchanged"
      );
      if (descendant) children.push(descendant);
    }

    return {
      key,
      path,
      status,
      hasDiffDescendant: children.some(
        node => node.status !== "unchanged" || node.hasDiffDescendant
      ),
      before: left,
      after: right,
      children,
    };
  }

  try {
    const root = visit(before ?? undefined, after ?? undefined, "$", "", true);
    return { root, differences, nodeCount };
  } catch (error) {
    if (error === LIMIT_REACHED) return null;
    throw error;
  }
}

export type Comparison = {
  result: DiffResult | null;
  beforeInvalid: boolean;
  afterInvalid: boolean;
  tooLarge: boolean;
  stale: boolean;
};

function read(input: string): { ok: true; value: JSONValue } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(input) as JSONValue };
  } catch {
    return { ok: false };
  }
}

export function compareInputs(
  before: string,
  after: string,
  current: DiffResult | null
): Comparison {
  const left = read(before);
  const right = read(after);
  if (!left.ok || !right.ok) {
    return {
      result: current,
      beforeInvalid: !left.ok,
      afterInvalid: !right.ok,
      tooLarge: false,
      stale: current !== null,
    };
  }
  const result = compare(left.value, right.value);
  return {
    result: result ?? current,
    beforeInvalid: false,
    afterInvalid: false,
    tooLarge: result === null,
    stale: result === null && current !== null,
  };
}
