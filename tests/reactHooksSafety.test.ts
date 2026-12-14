import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const REACT_HOOK_NAMES = new Set([
  "useState",
  "useEffect",
  "useMemo",
  "useCallback",
  "useRef",
  "useLayoutEffect",
  "useReducer",
  "useContext",
  "useId",
  "useTransition",
  "useDeferredValue",
  "useSyncExternalStore",
  "useImperativeHandle",
  "useInsertionEffect",
  "useOptimistic",
  "useActionState",
]);

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectSourceFiles(full));
    } else if (
      (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) &&
      !entry.name.endsWith(".test.ts") &&
      !entry.name.endsWith(".test.tsx")
    ) {
      out.push(full);
    }
  }
  return out;
}

function getHookName(expr: ts.LeftHandSideExpression): string | null {
  if (ts.isIdentifier(expr) && REACT_HOOK_NAMES.has(expr.text)) {
    return expr.text;
  }
  if (
    ts.isPropertyAccessExpression(expr) &&
    ts.isIdentifier(expr.expression) &&
    expr.expression.text === "React" &&
    REACT_HOOK_NAMES.has(expr.name.text)
  ) {
    return `React.${expr.name.text}`;
  }
  return null;
}

function isControlFlowNode(node: ts.Node): boolean {
  return (
    ts.isIfStatement(node) ||
    ts.isConditionalExpression(node) ||
    ts.isForStatement(node) ||
    ts.isForOfStatement(node) ||
    ts.isForInStatement(node) ||
    ts.isWhileStatement(node) ||
    ts.isDoStatement(node) ||
    ts.isSwitchStatement(node) ||
    ts.isTryStatement(node) ||
    ts.isCatchClause(node)
  );
}

function getFunctionName(fn: ts.FunctionLikeDeclarationBase): string | null {
  if (fn.name && ts.isIdentifier(fn.name)) return fn.name.text;
  const parent = fn.parent;
  if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
    return parent.name.text;
  }
  return null;
}

function isTopLevelComponentOrHook(fn: ts.FunctionLikeDeclarationBase): boolean {
  let ancestor: ts.Node | undefined = fn.parent;
  while (ancestor && !ts.isSourceFile(ancestor)) {
    if (ts.isFunctionLike(ancestor)) {
      return false;
    }
    ancestor = ancestor.parent;
  }
  const fnName = getFunctionName(fn);
  if (!fnName) return false;
  return /^[A-Z]/.test(fnName) || /^use[A-Z0-9_]/.test(fnName);
}

describe("React Rules of Hooks AST safety check", () => {
  it("never calls React hooks inside callbacks, loops, conditionals, or after early returns", () => {
    const srcDir = path.resolve(process.cwd(), "src");
    const files = collectSourceFiles(srcDir);
    const violations: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const sf = ts.createSourceFile(
        file,
        content,
        ts.ScriptTarget.Latest,
        true,
        file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
      );

      function walk(
        node: ts.Node,
        enclosingFn: ts.FunctionLikeDeclarationBase | null,
        controlDepth: number,
        seenReturnAtFnTopLevel: boolean
      ) {
        if (ts.isCallExpression(node)) {
          const hookName = getHookName(node.expression);
          if (hookName) {
            const line =
              sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
            const rel = path.relative(process.cwd(), file);
            if (!enclosingFn || !isTopLevelComponentOrHook(enclosingFn)) {
              violations.push(
                `${rel}:${line} — ${hookName}() called inside nested callback/non-component function`
              );
            } else if (controlDepth > 0) {
              violations.push(
                `${rel}:${line} — ${hookName}() called inside conditional/loop`
              );
            } else if (seenReturnAtFnTopLevel) {
              violations.push(
                `${rel}:${line} — ${hookName}() called after an early return`
              );
            }
          }
        }

        if (ts.isFunctionLike(node)) {
          const body = (node as ts.FunctionLikeDeclarationBase).body;
          if (!body) return;
          if (ts.isBlock(body)) {
            let returned = false;
            for (const stmt of body.statements) {
              walk(
                stmt,
                node as ts.FunctionLikeDeclarationBase,
                0,
                returned
              );
              if (hasDirectReturn(stmt)) {
                returned = true;
              }
            }
          } else {
            walk(body, node as ts.FunctionLikeDeclarationBase, 0, false);
          }
          return;
        }

        const nextDepth = isControlFlowNode(node)
          ? controlDepth + 1
          : controlDepth;
        ts.forEachChild(node, (child) => {
          walk(child, enclosingFn, nextDepth, seenReturnAtFnTopLevel);
        });
      }

      walk(sf, null, 0, false);
    }

    expect(violations).toEqual([]);
  }, 15_000);
});

function hasDirectReturn(stmt: ts.Statement): boolean {
  if (ts.isReturnStatement(stmt)) return true;
  if (ts.isIfStatement(stmt)) {
    return (
      hasDirectReturn(stmt.thenStatement) ||
      (stmt.elseStatement ? hasDirectReturn(stmt.elseStatement) : false)
    );
  }
  if (ts.isBlock(stmt)) {
    return stmt.statements.some((s) => hasDirectReturn(s));
  }
  return false;
}
