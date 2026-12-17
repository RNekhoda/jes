"""Verify the assembled JES distribution without network access."""
from build import BASE, RAW, OUT, SKILL, PLUGIN, WORD, read, check
from html.parser import HTMLParser
from zipfile import ZipFile
from urllib.parse import urljoin, urlsplit
import json
import re
import subprocess


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.parts, self.urls, self.ids, self.buttons, self.rules = [], [], set(), [], []
        self.reading = False
        self.feed(read(path))
        self.close()
        self.body = " ".join(" ".join(self.parts).split())

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "href" in a:
            self.urls.append(a["href"])
        if "id" in a:
            check(a["id"] not in self.ids, "duplicate id")
            self.ids.add(a["id"])
        if "data-copy" in a:
            self.buttons.append(a["data-copy"])
        if tag=="textarea" and a.get("id")=="rules":
            self.reading = True

    def handle_endtag(self, tag):
        if tag=="textarea":
            self.reading = False

    def handle_data(self,data):
        self.parts.append(data)
        if self.reading:
            self.rules.append(data)


def verify():
    index = json.loads(read(OUT/"index.json"))
    version = index["version"]
    start, catalog = Page(OUT/"index.html"), Page(OUT/"catalog.html")
    online, local = read(OUT/"JES-START.txt"), read(OUT/"JES-offline.txt")
    check(start.buttons==["rules","trial","probe"] and set(start.buttons)<=start.ids,"copy targets")
    check(sorted(start.urls)==["#inside","#setup","https://chatgpt.com/"], "two tutorial screens and ChatGPT")
    check({"setup","inside"}<=start.ids and "Что внутри JES" in start.body, "tutorial navigation")
    check("setup" in start.ids and "Подключите JES в ChatGPT" in start.body, "shared setup link")
    check(all(label in start.body for label in ("Создать проект", "Настройки проекта", "Инструкции", "Сохранить")), "project setup steps")
    check('<code id="trial">/JES</code>' in read(OUT/"index.html") and '<code id="probe">/JES проверка</code>' in read(OUT/"index.html"),"launch commands")
    check("".join(start.rules)==online and WORD not in online, "starter and site diverged")
    check(version in online and version in catalog.body and index["catalog"] in online, "version")
    check("references/" not in online and "автономная версия" in local and "заново открой" not in local, "nonportable instruction")
    check(WORD not in catalog.body, "probe should require a second request")
    plain = read(OUT/"catalog.txt")
    check(RAW+"catalog.txt" in online and WORD not in plain and version in plain, "text catalog")
    docs = [OUT/"index.html", OUT/"catalog.html", OUT/"visual/index.html", OUT/"visual/evidence.html", OUT/"visual/chair.html"]
    docs.append(OUT/"team/index.html")
    docs.append(OUT/"practice/index.html")
    practice = OUT/"v"/version/"activities"
    for row in json.loads(read(SKILL/"scripts/activities.json")):
        name=row["id"]+".txt"
        card=read(practice/name)
        check(name in read(practice/"index.txt") and card in local, "missing activity "+name)
        check(all(x in card and x in read(docs[-1]) for x in (row['name'],row['video'][0],row['source'][1])),name)
    check('Практикум' in online and 'activities/index.txt' in read(OUT/"v"/version/"use.txt"),"activity routing")
    from check_brief import verify_brief
    verify_brief(OUT, SKILL, version, online, local)
    from check_art import verify_art
    verify_art(OUT, SKILL, version, online, local)
    with ZipFile(OUT/"JES-plugin.zip") as z:
        check(z.testzip() is None, "corrupt zip")
        expected={f.relative_to(PLUGIN).as_posix() for f in PLUGIN.rglob("*") if f.is_file() and f.suffix in (".mjs",".md",".txt",".json",".svg",".psv",".html",".yaml")}
        check(set(z.namelist())==expected, str(expected.symmetric_difference(z.namelist())))
        mcp=json.loads(z.read("mcp.json"))["mcpServers"]["sefaria_texts"]
        check(mcp["url"]==index["sefaria"]["mcp"] and mcp["type"]=="streamable-http","MCP config")
        for name in ("topics.mjs","sources.mjs","verified.json"):
            check(read(OUT/"sources"/name)==read(SKILL/"scripts"/name),name)
        check(read(OUT/"sources/index.txt") in local,"snapshot")
        for fname in z.namelist():
            check((PLUGIN/fname).resolve().is_relative_to(PLUGIN.resolve()), fname)
            check(z.read(fname).decode() == (PLUGIN/fname).read_text(encoding="utf-8"), fname)
        for m in index["modules"]:
            key = m["id"]
            rel = f'v/{version}/{key}.html'
            check(m["url"] == BASE+rel and m["url"] in catalog.urls,key)
            doc = read(SKILL/"references"/(key+".md"))
            link = m["text_url"]
            check(link in plain and link == RAW+f"v/{version}/{key}.txt",key)
            article = read(OUT/link[len(RAW):])
            check(doc in article and version in article and (key!="ideas" or WORD in article), key)
            card = Page(OUT/rel)
            check(doc in local and version in card.body, key)
            for paragraph in doc.splitlines():
                if paragraph:
                    check(" ".join(paragraph.removeprefix("# ").split()) in card.body,key)
            if key=="ideas":
                check(WORD in card.body and "Первый приём" in card.body, key)
            docs.append(OUT/rel)
    for path in docs:
        for link in Page(path).urls:
            url = urljoin(BASE + path.relative_to(OUT).as_posix(), link)
            check(urlsplit(url).scheme=="https",link)
            if url.startswith(BASE):
                target=OUT/url[len(BASE):].split("#")[0]
                check((target/"index.html" if target.is_dir() else target).is_file(),link)
        check(not re.search(r'(?:[A-Za-z]:[\\/]+Users[\\/]|%%\w+%%)',read(path)),str(path))
    guide = read(OUT/"season/guide.txt")
    check(all(k in guide for k in ("00–05", "48–60", "фотоохоту", "kit.zip")) and "<script" not in guide, "plain guide")
    with ZipFile(OUT/"season/kit.zip") as kit:
        check(kit.testzip() is None and len(kit.namelist()) == 2,"season archive")
        for f in ("index.html","guide.html"):
            check(kit.read(f).decode() == (OUT/"season"/f).read_text(encoding="utf-8"),f)
    def registry(name):
        return json.loads(read(OUT/"library"/(name+".json")))
    og = registry("opengame")
    check(read(OUT/f"v/{version}/catalog.txt")==plain and f"v/{version}/catalog.txt" in online,"catalog mirror")
    for key, title, desc in og["mechanics"]:
        check(f"/templates/mechanics/{key}/SKILL.md" in read(OUT/"library/mechanics.txt"),key)
    check(len(og["games"])==475 and len(og["mechanics"])==14,"opengame")
    check(len(registry("education")["skills"])==165 and len(registry("components"))==150,"sources")
    for record in registry("education")["skills"]:
        check(record[3] in read(OUT/"library"/("edu-"+record[0]+".txt")),record[1])
    ids = {x[0] for x in og["games"] + og["mechanics"]}
    for key in re.findall("studio/#([a-z0-9-]+)",read(OUT/"library/play.txt")):
        check(key in read(OUT/"studio/index.html") and (key=="story" or key in ids),key)
    with ZipFile(OUT/"screen/kit.zip") as kit:
        check(set(kit.namelist())=={"index.html","guide.txt"},"screen archive")
        for fname in kit.namelist():
            check(kit.read(fname).decode()==(OUT/"screen"/fname).read_text(encoding="utf-8"),fname)
    subprocess.run(["node","tools/test-review.mjs"],cwd=OUT.parent,check=True)
    subprocess.run(["node","tools/test-workflow.mjs"],cwd=OUT.parent,check=True)
    subprocess.run(["node","tools/check-export.mjs"],cwd=OUT.parent,check=True)
    print("OK",version,len(docs),"pages + local fallback, routes, probe, copy actions and plugin")


if __name__=="__main__":
    verify()
