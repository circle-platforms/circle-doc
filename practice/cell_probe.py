"""Offline reproduction of a value/status collision. Only two reviewed Git blobs are read."""
from __future__ import annotations

import ast
import functools
import hashlib
import json
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

REVISION = "0abe2caa7a7549339a3faf964f407432b46e5a42"
SOURCES = {
    "table_cell.py": "79940f92689368e37bf748476f8efa65d22fee98b1253446042bf473cdb87548",
    "cell_runtime.py": "2e1224f9db9579d905bfb778ca7d1502a51952fa0a4f243e1c57b590316d50a3",
}


def load_parts(repo, name, definitions, constants, **namespace):
    data = subprocess.check_output(
        ["git", "-C", str(repo), "show", REVISION + ":scripts/real/bed-side/" + name]
    )
    if hashlib.sha256(data).hexdigest() != SOURCES[name]:
        raise ValueError("源码摘要不符，停止验证。")
    nodes = []
    for item in ast.parse(data).body:
        if isinstance(item, (ast.ClassDef, ast.FunctionDef)) and item.name in definitions:
            nodes.append(item)
        if isinstance(item, ast.Assign) and isinstance(item.targets[0], ast.Name):
            field = item.targets[0].id
            if field in constants:
                namespace[field] = ast.literal_eval(item.value)
    if len(nodes) != len(definitions) or not set(constants).issubset(namespace):
        raise ValueError("缺少本次验证所需的定义。")
    # Never import the runner, create a device, or start a gateway.
    exec(compile(ast.Module(body=nodes, type_ignores=[]), name, "exec"), namespace)
    return SimpleNamespace(**{k: namespace[k] for k in definitions + constants})


def sample(repo):
    table = load_parts(repo, "table_cell.py",
        ["CellSelectionError", "checked_value_policy", "checked_cell_value", "table_cell"],
        ["CELL_VALUE_POLICY"])
    runtime = load_parts(repo, "cell_runtime.py", ["CellDevice"],
        ["CELL_PICKED", "CELL_NOT_SELECTED"], functools=functools,
        CellSelectionError=table.CellSelectionError, table_cell=table.table_cell)
    tag = runtime.CELL_NOT_SELECTED
    # Expected values are specified independently. No return string stands for failure here.
    controls = [
        ("ordinary", "k|normal", "normal"),
        ("digits", "k|0003", "0003"),
        ("exact", "k|" + tag, tag),
        ("substring", "k|x-" + tag + "-y", "x-" + tag + "-y"),
        ("upper", "k|" + tag.upper(), tag.upper()),
        ("boundary", "k|" + "a" * 255, "a" * 255),
        ("too_long", "k|" + "a" * 256, None),
        ("no_row", "z|test", None),
        ("two_rows", "k|red\nk|blue", None),
        ("invalid_text", "k|a b", None),
    ]
    results = []
    for label, source, expected in controls:
        events, failures = [], []
        device = SimpleNamespace(consume=lambda payload: events.append(payload))
        checkpoint = SimpleNamespace(abs_found=lambda *args: failures.append(True))
        wrapper = runtime.CellDevice(device, table.CELL_VALUE_POLICY, checkpoint)
        options = dict(separator="|", columns=2, column=2)
        value = wrapper.table_cell(source, "where 1=k", **options)
        wrapper.consume("use " + value)
        assert len(failures) == int(expected is None)
        assert value == (tag if expected is None else expected)
        wanted = [] if expected is None else ["use " + expected]
        # Candidate model: propagate failure along a reference before formatting.
        # This is a separate offline control, not a change to the archived runtime.
        candidate = []
        try:
            result = table.table_cell(source, "where 1=k",
                                      value_policy=table.CELL_VALUE_POLICY, **options)
        except table.CellSelectionError:
            pass
        else:
            candidate.append("use " + result)
        results.append({
            "case": label, "valid": expected is not None, "invocations": len(events),
            "matches": wanted == events, "reference_matches": wanted == candidate,
        })
    return results


if __name__ == "__main__":
    if len(sys.argv) != 2 or not __debug__:
        raise SystemExit("请给出可信、包含历史提交的 Hub 源码目录，保留 Python 断言。")
    rows = sample(Path(sys.argv[1]))
    mismatches = [r["case"] for r in rows if not r["matches"]]
    print(json.dumps({"revision": REVISION, "sources": SOURCES,
                      "controls": rows, "differences": mismatches}, indent=2))
    if mismatches != ["exact", "substring"] or not all(r["reference_matches"] for r in rows):
        raise SystemExit(1)
