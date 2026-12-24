#!/usr/bin/env python3
"""news.json 모양 검사. 통과하면 0, 아니면 1."""
import json, re, sys, os
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "news.json")
d = json.load(open(p, encoding="utf-8"))
errs, seen = [], set()
items = d.get("items")
if not isinstance(items, list): errs.append("items가 목록이 아님"); items = []
if len(items) > 40: errs.append("40편 초과")
for a in items:
    i = a.get("id", "?")
    if not re.fullmatch(r"[0-9a-z-]{6,40}", str(i)): errs.append(f"{i}: id 모양")
    if i in seen: errs.append(f"{i}: id 중복")
    seen.add(i)
    if a.get("cat") not in ("report", "preview", "rank", "record", "locker"): errs.append(f"{i}: cat")
    if not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+09:00", str(a.get("at"))): errs.append(f"{i}: at")
    if not (isinstance(a.get("title"), str) and 5 <= len(a["title"]) <= 60): errs.append(f"{i}: 제목 길이")
    b = a.get("body")
    if not (isinstance(b, list) and b and all(isinstance(x, str) and x.strip() for x in b)): errs.append(f"{i}: body"); b = []
    n = sum(len(x) for x in b)
    if not 150 <= n <= 1000: errs.append(f"{i}: 본문 {n}자")
    if any("<" in x or ">" in x for x in b + [a.get("title", ""), a.get("sub", "")]): errs.append(f"{i}: 꺾쇠 금지")
    if not all(isinstance(t, str) and re.fullmatch(r"\d{1,3}", t) for t in a.get("tags", [])): errs.append(f"{i}: tags")
    for w in ("선제골", "역전", "동점골", "막판", "선방률"):
        if any(w in x for x in b + [a.get("title", "")]): errs.append(f"{i}: 금지어 {w}")
    s = a.get("score")
    if s is not None and not all(k in s for k in ("a", "as", "b", "bs")): errs.append(f"{i}: score")
print("\n".join(errs) if errs else f"OK {len(items)}편")
sys.exit(1 if errs else 0)
