#!/usr/bin/env python3
"""index.html로 새 디자인 미리보기 페이지(nhl.html)를 만든다. index.html은 바꾸지 않는다.
쓰는 법: 저장소 맨 위 폴더에서 python3 tools/nhl_preview.py
"""
import hashlib

s = open('index.html', encoding='utf-8').read()
v = hashlib.md5(open('nhl/nhl.js', 'rb').read() + open('nhl/nhl.css', 'rb').read()).hexdigest()[:8]


def once(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a)
    s = s.replace(a, b)


once('<html lang="ko"', '<html data-nhl-preview lang="ko"')
once('</head>', f'<meta name="robots" content="noindex"/>\n<link rel="stylesheet" href="nhl/nhl.css?v={v}"/>\n</head>')
once('</body>', f'<script src="nhl/nhl.js?v={v}"></script>\n</body>')
open('nhl.html', 'w', encoding='utf-8').write(s)
print('nhl.html', v)
