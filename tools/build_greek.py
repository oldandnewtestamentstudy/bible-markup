#!/usr/bin/env python3
"""SBLGNT + MorphGNT -> per-book JSON aligned to Synodal verse numbering.

Output data/grc/<Book>.json: {"id", "ch": [[ [verse, [[word, lemma, code], ...]] , ...], ...]}
Synodal verses without a Greek counterpart are simply absent (the app marks them).
Alignment fixes: SBLGNT Rev 12:18 joins Synodal Rev 13:1; SBLGNT 2 Cor 11:33 joins Synodal 11:32.
"""
import json, os, re, sys, collections

SB, OUT = sys.argv[1], sys.argv[2]
MAP = {'Mt':'Matt','Mk':'Mark','Lk':'Luke','Jn':'John','Ac':'Acts','Ro':'Rom','1Co':'1Cor','2Co':'2Cor',
       'Ga':'Gal','Eph':'Eph','Php':'Phil','Col':'Col','1Th':'1Thess','2Th':'2Thess','1Ti':'1Tim','2Ti':'2Tim',
       'Tit':'Titus','Phm':'Phlm','Heb':'Heb','Jas':'Jas','1Pe':'1Pet','2Pe':'2Pet','1Jn':'1John','2Jn':'2John',
       '3Jn':'3John','Jud':'Jude','Re':'Rev'}
MOVE = {('Rev', 12, 18): ('Rev', 13, 1, 'prepend'), ('2Cor', 11, 33): ('2Cor', 11, 32, 'append')}
CRIT = re.compile(r"[⸀-⸅]")

os.makedirs(os.path.join(OUT, "grc"), exist_ok=True)
total = 0
for f in sorted(os.listdir(SB)):
    if not f.endswith(".txt"):
        continue
    bid = MAP[f.split("-")[1]]
    verses = collections.OrderedDict()
    for line in open(os.path.join(SB, f), encoding="utf-8"):
        bcv, pos, parse, text, word, norm, lemma = line.split()
        c, v = int(bcv[2:4]), int(bcv[4:6])
        text = CRIT.sub("", text)
        code = pos + parse.replace("-", ".")
        verses.setdefault((c, v), []).append([text, lemma, code])
    for (b, c, v), (b2, c2, v2, how) in MOVE.items():
        if b == bid and (c, v) in verses:
            moved = verses.pop((c, v))
            tgt = verses[(c2, v2)]
            verses[(c2, v2)] = moved + tgt if how == "prepend" else tgt + moved
    syn = json.load(open(os.path.join(OUT, "syn", bid + ".json"), encoding="utf-8"))["ch"]
    chapters = []
    for ci, ch in enumerate(syn, 1):
        row = [[v, verses.pop((ci, v))] for v, _ in ch if (ci, v) in verses]
        chapters.append(row)
        total += sum(len(w) for _, w in row)
    assert not verses, (bid, list(verses)[:5])
    with open(os.path.join(OUT, "grc", bid + ".json"), "w", encoding="utf-8") as fh:
        json.dump({"id": bid, "ch": chapters}, fh, ensure_ascii=False, separators=(",", ":"))
print("greek words:", total)
