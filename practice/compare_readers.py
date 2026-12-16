"""Optional differential check. The matching private reader must already be available locally."""
import ast
import hashlib
import inspect
import json
import re
import sys
from collections import Counter
from pathlib import Path

READER_DIGEST = "e69cac24ab762c93c6b76ef1f7b1e6ba3854db2d2c236dfe1769bd54e88c7adf"
FUNCTIONS = {"_split_parameter_parts", "_unquote_parameter", "_keyword_split",
             "get_parameter", "_raw_call_arguments"}


def decoder(path):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != READER_DIGEST:
        raise ValueError("读取器版本不同，无法复核本组数据。")
    defs = [node for node in ast.parse(data).body
            if isinstance(node, ast.FunctionDef) and node.name in FUNCTIONS]
    if len(defs) != len(FUNCTIONS):
        raise ValueError("缺少参数读取函数。")
    # Use only the five pure functions in the reviewed revision. Do not load a runner or its modules.
    env = {"re": re}
    exec(compile(ast.Module(body=defs, type_ignores=[]), "reader", "exec"), env)
    return env["_raw_call_arguments"]


def command(line, prompt=None, timeout=None):
    raise AssertionError("只核对参数，不执行操作。")


def judge(read, cell, value):
    if cell["stage"] != "ok":
        return "not_generated"
    try:
        args, kwargs = read(cell["g"], "command")
        actual = inspect.signature(command).bind(*args, **kwargs)
    except (TypeError, ValueError):
        return "parser_or_binding_rejected"
    return "same" if actual.arguments == {"line": "demo show", "prompt": value} else "different"


def review(read, records):
    by_form = {k: Counter() for k in ("named", "positional")}
    decisions = Counter()
    encoded = []
    for record in records:
        results = []
        for form, counts in by_form.items():
            result = judge(read, record[form], record["value"])
            counts[result] += 1
            results.append(result)
        decisions["named" if results[0] == "same" else
                  "positional" if results[1] == "same" else "unresolved"] += 1
        encoded.append(results)
    return {"counts": by_form, "decisions": decisions, "outcomes": encoded}


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("请提供已获授权的本地参数读取器，并从标准输入读取合成样本。")
    raw = json.load(sys.stdin)
    read = decoder(Path(sys.argv[1]))
    if len(raw["workbook"]) != 13 or len(raw["codec"]) != 819:
        raise ValueError("样本数量不符。")
    print(json.dumps({k: review(read, raw[k]) for k in ["workbook", "codec"]}, indent=2))
