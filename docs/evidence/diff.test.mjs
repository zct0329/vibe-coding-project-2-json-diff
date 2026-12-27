import assert from "node:assert/strict";
import test from "node:test";
import { compare, compareInputs } from "../../apps/www/src/features/diff/model.ts";

function nodes(node) {
  return [node, ...node.children.flatMap(nodes)];
}

test("AC-01 object keys match independently of order", () => {
  assert.equal(compare({ a: 1, b: 2 }, { b: 2, a: 1 }).differences, 0);
});

test("AC-02 array positions and value types matter", () => {
  assert.equal(compare([1, 2], [0, 1, 2]).differences, 3);
  assert.equal(compare(1, "1").root.status, "changed");
  assert.equal(compare(1, "1").differences, 1);
});

test("AC-03 null means missing without shifting array indices", () => {
  const { root, differences } = compare({ a: null, items: [1, null, 3] }, { items: [1, 2, 3] });
  assert.equal(differences, 1);
  assert.deepEqual(nodes(root).map(({ path, status }) => [path, status]), [
    ["", "unchanged"], ["/items", "unchanged"], ["/items/0", "unchanged"],
    ["/items/1", "added"], ["/items/2", "unchanged"],
  ]);
  assert.equal(compare(null, 1).root.status, "added");
  assert.equal(compare(null, null).differences, 0);
});

test("AC-04 subtree changes count once and label all descendants", () => {
  const { root, differences } = compare({ old: { x: 1, y: 2 } }, { new: [3] });
  assert.equal(differences, 2);
  assert.deepEqual(nodes(root).slice(1).map(node => node.status), [
    "removed", "removed", "removed", "added", "added",
  ]);
});

test("AC-05 three changes retain the parent path and deleted value", () => {
  const result = compare(
    { user: { name: "Lin", age: 24, active: true } },
    { user: { name: "Lin", age: 25, role: "editor" } }
  );
  assert.equal(result.differences, 3);
  const user = result.root.children[0];
  assert.equal(user.status, "unchanged");
  assert.equal(user.hasDiffDescendant, true);
  const active = user.children.find(node => node.key === "active");
  assert.equal(active.status, "removed");
  assert.equal(active.before, true);
  assert.equal(active.after, undefined);
});

test("AC-06 JSON Pointer escapes paths and preserves before and after", () => {
  const { root, differences } = compare({ "": 1, "/": 1, "~": 1 }, { "": 2, "/": 2, "~": 2 });
  assert.equal(differences, 3);
  assert.deepEqual(root.children.map(node => node.path), ["/", "/~1", "/~0"]);
  assert.ok(root.children.every(node => node.before === 1 && node.after === 2 && node.status === "changed"));
});

test("AC-07 limit counts deleted nodes and preserves previous result on overflow", () => {
  assert.equal(compare(new Array(1999).fill(1), []).nodeCount, 2000);
  assert.equal(compare(new Array(2000).fill(1), []), null);
  const previous = compare({ a: 1 }, {});
  const result = compareInputs(JSON.stringify(new Array(2000).fill(1)), "[]", previous);
  assert.equal(result.result, previous);
  assert.ok(result.tooLarge && result.stale);
});

test("AC-08 initial invalid inputs are marked independently without stale result", () => {
  const both = compareInputs("{", "[", null);
  assert.deepEqual(both, { result: null, beforeInvalid: true, afterInvalid: true, tooLarge: false, stale: false });
  const one = compareInputs("{}", "[", null);
  assert.ok(!one.beforeInvalid && one.afterInvalid && !one.stale);
});

test("AC-09 previous result stays until both inputs recover", () => {
  const first = compareInputs("{}", '{"x":1}', null).result;
  const both = compareInputs("{", "[", first);
  assert.ok(both.beforeInvalid && both.afterInvalid && both.stale);
  assert.equal(both.result, first);
  const one = compareInputs("{}", "[", both.result);
  assert.ok(!one.beforeInvalid && one.afterInvalid && one.stale);
  assert.equal(one.result, first);
  const recovered = compareInputs("{}", "{}", one.result);
  assert.ok(!recovered.stale && !recovered.beforeInvalid && !recovered.afterInvalid);
  assert.equal(recovered.result.differences, 0);
});
