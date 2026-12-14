"""Verify the assembled JES distribution without network access."""
from build import BASE, RAW, OUT, SKILL, PLUGIN, WORD, read, check
from html.parser import HTMLParser
from zipfile import ZipFile
from urllib.parse import urljoin, urlsplit
import json
import re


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
    check(set(start.buttons)=={"rules","probe","trial"} and set(start.buttons)<=start.ids,"copy targets")
    check("".join(start.rules)==online and WORD not in online, "starter and site diverged")
    check(version in online and version in catalog.body and index["catalog"] in online, "version")
    check("references/" not in online and BASE not in local, "nonportable instruction")
    check(WORD not in catalog.body, "probe should require a second request")
    plain = read(OUT/"catalog.txt")
    check(RAW+"catalog.txt" in online and WORD not in plain and version in plain, "text catalog")
    docs = [OUT/"index.html", OUT/"catalog.html"]
    with ZipFile(OUT/"JES-plugin.zip") as z:
        check(z.testzip() is None, "corrupt zip")
        check(len(z.namelist()) == len(index["modules"])+3, "unexpected ZIP entry")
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
                check((OUT/(url[len(BASE):] or "index.html")).is_file(),link)
        check(not re.search(r'(?:[A-Za-z]:[\\/]+Users[\\/]|%%\w+%%)',read(path)),str(path))
    print("OK",version,len(docs),"pages + local fallback, routes, probe, copy actions and plugin")


if __name__=="__main__":
    verify()
