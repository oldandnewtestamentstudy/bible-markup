#!/usr/bin/env python3
"""Convert the Synodal text (bible.by plaintext, UTF-8) into per-book JSON for the app.

Keeps only the 66 canonical books, Russian (Synodal/ECB) book order,
Synodal chapter/verse numbering. Drops unnumbered inserts (Prayer of Manasseh,
Esther additions, Job note) and Daniel's additions (3:24-90, ch. 13-14).
Keeps Synodal markup: _italic_ (words added by translators) and [ ] (LXX additions).
"""
import json, os, re, sys

SRC, OUT = sys.argv[1], sys.argv[2]

# file prefix -> (osis id, short ru, display name)
BOOKS = [
    ("01", "Gen", "Быт", "Бытие"), ("02", "Exod", "Исх", "Исход"), ("03", "Lev", "Лев", "Левит"),
    ("04", "Num", "Чис", "Числа"), ("05", "Deut", "Втор", "Второзаконие"),
    ("06", "Josh", "Нав", "Иисус Навин"), ("07", "Judg", "Суд", "Судьи"), ("08", "Ruth", "Руф", "Руфь"),
    ("09", "1Sam", "1Цар", "1-я Царств"), ("10", "2Sam", "2Цар", "2-я Царств"),
    ("11", "1Kgs", "3Цар", "3-я Царств"), ("12", "2Kgs", "4Цар", "4-я Царств"),
    ("13", "1Chr", "1Пар", "1-я Паралипоменон"), ("14", "2Chr", "2Пар", "2-я Паралипоменон"),
    ("15", "Ezra", "Езд", "Ездра"), ("16", "Neh", "Неем", "Неемия"), ("20", "Esth", "Есф", "Есфирь"),
    ("21", "Job", "Иов", "Иов"), ("22", "Ps", "Пс", "Псалтирь"), ("23", "Prov", "Прит", "Притчи"),
    ("24", "Eccl", "Еккл", "Екклесиаст"), ("25", "Song", "Песн", "Песнь песней"),
    ("28", "Isa", "Ис", "Исаия"), ("29", "Jer", "Иер", "Иеремия"), ("30", "Lam", "Плач", "Плач Иеремии"),
    ("33", "Ezek", "Иез", "Иезекииль"), ("34", "Dan", "Дан", "Даниил"), ("35", "Hos", "Ос", "Осия"),
    ("36", "Joel", "Иоил", "Иоиль"), ("37", "Amos", "Ам", "Амос"), ("38", "Obad", "Авд", "Авдий"),
    ("39", "Jonah", "Ион", "Иона"), ("40", "Mic", "Мих", "Михей"), ("41", "Nah", "Наум", "Наум"),
    ("42", "Hab", "Авв", "Аввакум"), ("43", "Zeph", "Соф", "Софония"), ("44", "Hag", "Агг", "Аггей"),
    ("45", "Zech", "Зах", "Захария"), ("46", "Mal", "Мал", "Малахия"),
    ("51", "Matt", "Мф", "От Матфея"), ("52", "Mark", "Мк", "От Марка"), ("53", "Luke", "Лк", "От Луки"),
    ("54", "John", "Ин", "От Иоанна"), ("55", "Acts", "Деян", "Деяния"), ("56", "Jas", "Иак", "Иакова"),
    ("57", "1Pet", "1Пет", "1-е Петра"), ("58", "2Pet", "2Пет", "2-е Петра"),
    ("59", "1John", "1Ин", "1-е Иоанна"), ("60", "2John", "2Ин", "2-е Иоанна"),
    ("61", "3John", "3Ин", "3-е Иоанна"), ("62", "Jude", "Иуд", "Иуды"),
    ("63", "Rom", "Рим", "Римлянам"), ("64", "1Cor", "1Кор", "1-е Коринфянам"),
    ("65", "2Cor", "2Кор", "2-е Коринфянам"), ("66", "Gal", "Гал", "Галатам"),
    ("67", "Eph", "Еф", "Ефесянам"), ("68", "Phil", "Флп", "Филиппийцам"),
    ("69", "Col", "Кол", "Колоссянам"), ("70", "1Thess", "1Фес", "1-е Фессалоникийцам"),
    ("71", "2Thess", "2Фес", "2-е Фессалоникийцам"), ("72", "1Tim", "1Тим", "1-е Тимофею"),
    ("73", "2Tim", "2Тим", "2-е Тимофею"), ("74", "Titus", "Тит", "Титу"),
    ("75", "Phlm", "Флм", "Филимону"), ("76", "Heb", "Евр", "Евреям"), ("77", "Rev", "Откр", "Откровение"),
]

files = {f[:2]: f for f in os.listdir(SRC) if f.endswith(".txt")}
os.makedirs(os.path.join(OUT, "syn"), exist_ok=True)
index, total = [], 0
for pre, osis, short, name in BOOKS:
    chapters, cur = [], None
    with open(os.path.join(SRC, files[pre]), encoding="utf-8") as fh:
        for raw in fh:
            line = raw.rstrip("\r\n").strip()
            m = re.match(r"^=== (\d+) ===$", line)
            if m:
                n = int(m.group(1))
                assert n == len(chapters) + 1, (osis, n)
                cur = []
                chapters.append(cur)
                continue
            m = re.match(r"^(\d+) (.+)$", line)
            if m and cur is not None:
                v, t = int(m.group(1)), m.group(2).strip()
                t = t.replace(" -- ", " — ").replace("--", "—")
                t = re.sub(r"\s+", " ", t)
                cur.append([v, t])
    if osis == "Dan":
        chapters = chapters[:12]
        chapters[2] = [x for x in chapters[2] if not 24 <= x[0] <= 90]
    for c in chapters:
        nums = [v for v, _ in c]
        assert nums == sorted(nums) and len(set(nums)) == len(nums), (osis, nums[:5])
    total += sum(len(c) for c in chapters)
    with open(os.path.join(OUT, "syn", osis + ".json"), "w", encoding="utf-8") as fh:
        json.dump({"id": osis, "ch": chapters}, fh, ensure_ascii=False, separators=(",", ":"))
    index.append({"id": osis, "s": short, "n": name, "c": len(chapters),
                  "t": "nt" if int(pre) >= 51 else "ot"})

with open(os.path.join(OUT, "books.json"), "w", encoding="utf-8") as fh:
    json.dump(index, fh, ensure_ascii=False, separators=(",", ":"))
print(len(index), "books,", total, "verses")
