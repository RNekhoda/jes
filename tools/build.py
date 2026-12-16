"""Build the JES starter, portable plugin and static GitHub Pages. Python 3.10+."""
from pathlib import Path
from html import escape
from html.parser import HTMLParser
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json
import re
import hashlib

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs"
PLUGIN = ROOT / "plugins/jes"
SKILL = PLUGIN / "skills/jes"
BASE = "https://rnekhoda.github.io/jes/"
RAW = "https://raw.githubusercontent.com/RNekhoda/jes/main/docs/"
WORD = "переплёт"
SEP = "\n## Библиотека\n"


def read(path):
    return path.read_text(encoding="utf-8-sig").strip()


def put(target, content):
    path = OUT / target
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content.strip() + "\n", encoding="utf-8", newline="\n")


def check(ok, err):
    if not ok:
        raise ValueError(err)


def rich(text):
    return re.sub(r'https://[A-Za-z0-9._/#:?=%&;-]+',lambda m:'<a href="'+m[0]+'">'+m[0]+'</a>',escape(text))


def sources():
    scripts = SKILL / "scripts"
    archive = [PLUGIN / "mcp.json"]
    for name in ("sources.mjs","topics.mjs","lookup.mjs","verified.json"):
        src = scripts/name
        archive.append(src)
        if name != "lookup.mjs":
            put("sources/"+name,read(src))
    data=json.loads(read(scripts/"verified.json"))
    rows=[json.loads(line.strip().rstrip(",")) for line in read(scripts/"topics.mjs").splitlines()
          if line.strip().startswith('["')]
    check(len(data)==len(rows)==12,"topic count")
    text=["JES Sources · Короткие фрагменты по сверке с Sefaria. Оригиналы даны без огласовок. Русский вопрос придуман JES. Комментарии и параллели указаны для чтения, их содержание не пересказано."]
    for d, (key,title,_,ref,q,prompt,c,p) in zip(data,rows):
        check((key,ref,q,c,p)==(d["id"],d["ref"],d["fragment"],d["comment"]["ref"],d["parallel"]["ref"]),"stale fragment "+key)
        check(d["match"] in ("exact","normalized"),"fragment mismatch")
        text.append(f'{title} · {key}\n{ref} · {d["url"]}\n{q}\n{d["edition"]} · {d["license"]} · {d["checked"][:10]}\nКомментарий · {c} · {d["comment"]["url"]}\nПараллель · {p} · {d["parallel"]["url"]}\nЗадание JES · {prompt}')
    put("sources/index.txt","\n\n".join(text))
    return archive


class GuideText(HTMLParser):
    """Keep the text read by web tools in sync with the printable guide."""
    def __init__(self):
        super().__init__()
        self.active = False
        self.lines = []

    def handle_starttag(self, tag, attrs):
        if tag in {"p", "h1", "h2", "time", "blockquote", "li"}:
            self.active = True
            self.lines.append("")

    def handle_data(self, data):
        if self.active:
            self.lines[-1] += data

    def handle_endtag(self, tag):
        if tag in {"p", "h1", "h2", "time", "blockquote", "li"}:
            self.active = False


def season_kit():
    folder = OUT/"season"
    guide = GuideText()
    guide.feed(read(folder/"guide.html"))
    guide.close()
    put("season/guide.txt", f"JES · EnerJew\n{BASE}season/\n{BASE}season/guide.html\n{BASE}season/kit.zip\n\n"
        + "\n".join(line.strip() for line in guide.lines))
    with ZipFile(folder/"kit.zip","w") as z:
        for name in ("index.html","guide.html"):
            info = ZipInfo(name, date_time=(2026,1,1,0,0,0))
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            z.writestr(info, (folder/name).read_bytes().replace(b"\r\n", b"\n"))


def page(title, content):
    return f"""<!doctype html>
<html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)} · JES</title>
<link rel="stylesheet" href="{BASE}paper.css"></head>
<body><main>{content}</main></body></html>"""


def render(template, values):
    for k,v in values.items():
        template = template.replace("%%" + k + "%%", escape(str(v)))
    check("%%" not in template, "unknown template field")
    return template


def build():
    season_kit()
    meta = json.loads(read(PLUGIN / "plugin.json"))
    version = meta["version"]
    check(re.fullmatch(r"\d+\.\d+\.\d+", version), "version")
    check(meta["name"] == "jes", "plugin")
    hub = json.loads(read(ROOT / ".agents/plugins/marketplace.json"))["plugins"][0]
    check(hub["name"] == "jes" and hub["source"]["path"] == "./plugins/jes", "marketplace")
    raw = read(SKILL / "SKILL.md")
    check(raw.startswith("---\nname: jes\ndescription: "), "frontmatter")
    head, rest = raw.split("\n---\n", 1)[1].strip().split(SEP)
    check(head.startswith("# JES " + version + " · "), "version mismatch")
    online = head.strip() + "\n\n" + read(ROOT / "tools/online.md").replace("%%VERSION%%", version)
    check(BASE+"catalog.html" in online and WORD not in online and len(online)<7600,"starter")
    check(RAW+"catalog.txt" in online, "missing plain-text URL")
    local = head.strip() + "\n\n## Работа с файлом\n\n" + (
        "Это автономная версия. Используй карточки ниже по задаче. Не утверждай, что читал сайт. "
        "На /JES проверка и /JES версия сообщи локальную версию и отсутствие сетевой проверки.")
    modules, paths = [], []
    files = [PLUGIN / "plugin.json", SKILL / "SKILL.md", SKILL / "agents/openai.yaml"]
    files.extend(sources())
    for row in rest.splitlines():
        if not row.startswith("- "):
            continue
        match = re.fullmatch(r"- \[([^\]]+)\]\(references/([a-z0-9-]+)\.md\) — (.+)",row)
        check(match, "bad reference " + row)
        name, key, trigger = match.groups()
        path = SKILL / "references" / (key+".md")
        check(path not in paths and path.is_file(), key)
        paths.append(path)
        doc = read(path)
        title,body = doc.split("\n\n",1)
        check(title.startswith("# ") and len(body)>120, "empty: "+key)
        target = f"v/{version}/{key}.html"
        content = f'<header><a href="{BASE}catalog.html">JES · Каталог</a> / {version}</header>'
        content += f'<h1>{escape(title[2:])}</h1>'
        content += "\n".join(f"<p>{rich(p).replace(chr(10),'<br>')}</p>" for p in body.split("\n\n"))
        if key in ("styles","objects","rebbe-review","visual"):
            dest = "evidence.html" if key=="rebbe-review" else ("#objects" if key=="objects" else "")
            content += f'<footer><a href="{BASE}visual/{dest}">Открыть атлас и источники JES</a></footer>'
        if key in ("brief","goals","adapt","feedback"):
            content += f'<footer><a href="{BASE}team/">Эфир на двоих · три варианта и лист наблюдения</a></footer>'
        if key == "ideas":
            content += f'<footer>Контрольное слово для проверки связи — {WORD}.</footer>'
        if key == "de-ai":
            content += '<footer><a href="https://github.com/Nanako0129/sepia">Sepia · первоисточник подхода</a></footer>'
        put(target, page(title[2:],content))
        plain = f"v/{version}/{key}.txt"
        article = f"JES {version} · {name}\n\n"+doc
        if key == "ideas":
            article += f"\n\nКонтрольное слово для проверки связи — {WORD}."
        if key == "de-ai":
            article += "\n\nSepia · первоисточник подхода https://github.com/Nanako0129/sepia"
        put(plain, article)
        modules.append(dict(id=key, title=name, use=trigger, url=BASE+target, text_url=RAW+plain))
        local += "\n\n" + doc
    check(set(paths)==set((SKILL / "references").glob("*.md")), "missing cards")
    check({"brief","goals","ideas","adapt","feedback","de-ai","visual","images","slides","stickers"}<=
          {m["id"] for m in modules}, "required card missing")
    files.extend(paths)
    from art import publish
    extras, supplement = publish(SKILL, version, put, BASE)
    files.extend(extras)
    local += supplement
    from workflow import publish as build_paths
    runtime,packs = build_paths(SKILL,OUT,version,BASE,RAW,put)
    files.extend(runtime)
    local += packs
    catalog = f'<header><a href="{BASE}">JES</a> / {version}</header><h1>Каталог JES {version}</h1>'
    catalog += '<p><a href="'+BASE+'screen/">За рамкой · игра и пособие</a> · <a href="'+BASE+'v/'+version+'/use.txt">Подбор по действию</a>. Все ссылки ведут на карточки одного выпуска.</p><ol>'
    for m in modules:
        catalog += f'\n<li><a href="{m["url"]}">{escape(m["title"])}</a> — {escape(m["use"])}.</li>'
    put("catalog.html", page("Каталог",catalog+f'</ol><footer><a href="{BASE}team/">Пример 1 + 2</a> · <a href="{BASE}visual/">Атлас</a> · <a href="{BASE}visual/evidence.html">Основания</a> · <a href="{BASE}sources/">Sefaria</a> · <a href="{BASE}studio/">Собрать игру</a> · <a href="{BASE}season/">Вечеринка EnerJew</a> · <a href="{BASE}library/">Библиотека</a></footer>' ))
    put("catalog.txt", f"Каталог JES {version}\n\nПодбор по действию {RAW}v/{version}/use.txt\nГотовый модуль о скриншоте {BASE}screen/\n\n" + "\n".join(
        f'{m["title"]} — {m["use"]}\n{m["text_url"]}' for m in modules))
    put(f"v/{version}/catalog.txt", read(OUT/"catalog.txt"))
    og = json.loads(read(OUT/"library/opengame.json"))
    put("library/mechanics.txt", "OpenGame · 14 исходных описаний механик. Ссылки для чтения.\n\n" +
        "\n\n".join(f"{title} · {desc}\nhttps://raw.githubusercontent.com/{og['repo']}/templates/mechanics/{key}/SKILL.md"
                    for key, title, desc in og["mechanics"]))
    put("index.json", json.dumps(dict(version=version, catalog=BASE+"catalog.html", modules=modules,
                                 workflow={"router":RAW+f"v/{version}/use.txt","manifest":RAW+f"v/{version}/manifest.json"},
                                 products={k:BASE+k+"/" for k in ("screen","season","studio","library","sources","visual","team")},
                                 sefaria={"index":RAW+"sources/index.txt","verified":RAW+"sources/verified.json","mcp":"https://chat.sefaria.org/mcp"},
                                 registries={k:BASE+"library/"+k+".json" for k in ("components","opengame","education")}),
                                 indent=2, ensure_ascii=False))
    put("JES-START.txt", online)
    put("JES-offline.txt", local+"\n\n## Сохранённые сверки\n\n"+read(OUT/"sources/index.txt"))
    put("index.html", render(read(ROOT/"tools/start.html"), {
        "VERSION":version, "INSTRUCTIONS":online, "COUNT":len(paths)}))
    put("paper.css",read(ROOT/"tools/paper.css"))
    (OUT/".nojekyll").touch()
    archive = OUT/"JES-plugin.zip"
    with ZipFile(archive, "w") as z:
        for path in files:
            check(path.resolve().is_relative_to(PLUGIN.resolve()) and not path.is_symlink(),"bad path")
            item = ZipInfo(path.relative_to(PLUGIN).as_posix(), date_time=(2026,1,1,0,0,0))
            item.compress_type = ZIP_DEFLATED
            item.external_attr = 0o100644 << 16
            z.writestr(item,path.read_bytes().replace(b"\r\n",b"\n"))
    with ZipFile(archive) as z:
        check(z.testzip() is None and len(z.namelist()) == len(files), "bad zip")
    print(f'JES {version} / {len(paths)} cards / {len(online)} starter characters / '
          f'ZIP {hashlib.sha256(archive.read_bytes()).hexdigest()[:12]}')


if __name__ == "__main__":
    build()
