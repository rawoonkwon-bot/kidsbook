#!/usr/bin/env python3
"""올리기 직전에 돌리기:  python3 mksw.py [번호]
sw.js 의 파일 지문표(FILES)를 지금 파일로 다시 만든다. 번호를 주면 kbc-v번호도 바꾼다.
안 돌리고 번호만 올려도 앱은 예전 방식(늘 서버 먼저)으로 안전하게 돈다."""
import glob, hashlib, json, re, sys
s = open("sw.js", encoding="utf-8").read()
if len(sys.argv) > 1: s = re.sub(r'const CACHE = "kbc-v\d+"', f'const CACHE = "kbc-v{int(sys.argv[1])}"', s, count=1)
v = re.search(r'const CACHE = "(kbc-v\d+)"', s)[1]
fs = sorted(f for e in ("js", "css", "html", "svg", "json") for f in glob.glob("*." + e) if f not in ("sw.js", "vercel.json", "package.json"))
m = {"/" + f: hashlib.sha1(open(f, "rb").read()).hexdigest()[:12] for f in fs}
s = re.sub(r'const FILES_FOR = "[^"]*";', f'const FILES_FOR = "{v}";', s, count=1)
s = re.sub(r"const FILES = \{.*?\};", lambda _: "const FILES = " + json.dumps(m, separators=(",", ":")) + ";", s, count=1, flags=re.S)
open("sw.js", "w", encoding="utf-8").write(s); print(v, len(m), "files")
