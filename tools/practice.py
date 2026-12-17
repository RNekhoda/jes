"""Publish the same small activity cards to ChatGPT, the offline file and the plugin."""
from html import escape
from urllib.parse import quote_plus
import re


def publish(rows, root, raw, put, packs):
    head = "Практикум JES · выбери по действию и времени один подходящий пример. Перенеси его в тему занятия. Если выбор не подходит, см. поиск в карточке «Практикум».\n" + raw + root + "activities.txt"
    index = [head]
    cards = []
    kinds = {"movement": "Командная игра", "workshop": "Мастер-класс"}
    for row in rows:
        key = row["id"]
        path = f"activities/{key}.txt"
        assert re.fullmatch("[a-z-]+",key) and path not in packs
        title = f"{row['name']} · {kinds[row['kind']]} · {row['age']}+ · {row['minutes']} мин"
        if row.get('quiet'):
            title += ' · можно спокойно, без реквизита'
        index.append(title + " · " + row["aim"] + "\n" + raw + root + path)
        parts = [row['aim'],row['kit'],row['play'],row['check'],row['access']]
        video, name, hint = row['video']
        assert re.fullmatch('[a-zA-Z0-9_-]{11}',video)
        links = [row['source'], ["YouTube · "+name, "https://www.youtube.com/watch?v="+video]]
        if row.get('board'):
            board, url, owner = row['board']
            links += [["Pinterest · "+board,url],["Подборка на сайте автора",owner]]
        elif row.get('pins'):
            links.append(["Поиск идей в Pinterest","https://www.pinterest.com/search/pins/?q="+quote_plus(row['pins'])])
        assert all(url.startswith("https://") for _,url in links)
        row['links'] = links
        refs = [label+' · '+url for label,url in links]
        packs[path] = '\n\n'.join([title,*parts,'Для подготовки · '+hint,*refs])
        put(root+path,packs[path])
        body = ''.join('<p>'+escape(p)+'</p>' for p in parts)
        anchors = ''.join(f'<a href="{escape(url)}">{escape(label)} ↗</a>' for label,url in links)
        cards.append(f'<article id="{key}" data-kind="{row["kind"]}"><small>{escape(title.split(" · ",1)[1])}</small>'
                     f'<h2>{escape(row["name"])}</h2>{body}<aside><b>Для подготовки</b> · {escape(hint)}{anchors}</aside></article>')
    put(root+'activities/index.txt','\n\n'.join(index))
    put('practice/index.html','''<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Практикум JES · Мастер-классы и игры</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f8f6ec;color:#172240;font:17px/1.5 "Segoe UI",Arial,sans-serif}
main{max-width:1060px;margin:auto;padding:28px 4%}h1,h2{letter-spacing:-.04em;line-height:1.1;margin:10px 0}
h1{font-size:clamp(35px,5vw,54px)}h2{font-size:28px}a,small{color:#193ed2;font-weight:650}p{margin:.65em 0}
nav{display:flex;flex-wrap:wrap;gap:6px;margin:20px 0}button{padding:10px 16px;font:inherit;color:inherit;border:1px solid #dce0ea;background:white;border-radius:22px;cursor:pointer}
button[aria-pressed=true]{background:#193ed2;color:white}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr));gap:16px}
article{background:white;border:1px solid #dce0ea;border-radius:22px;padding:clamp(18px,3vw,30px);scroll-margin-top:12px;overflow-wrap:anywhere}
article:target{outline:3px solid #193ed2}article p:first-of-type{font-weight:650}aside{background:#f2f5ff;padding:16px;border-radius:12px;font-size:16px}aside a{display:block;margin-top:8px}
@media print{body{background:white}nav{display:none}section{display:block}article{break-inside:avoid}aside a:after{content:" " attr(href)}}
</style><main><a href="../">JES</a><h1>Мастер-классы и игры</h1>
<p>Выберите, что участники попробуют сами. В каждой карточке есть ход занятия, проверка и ссылки для подготовки. Все задания можно провести без интернета.</p>
<nav aria-label="Вид занятия"><button aria-pressed="true" data-filter="">Все</button><button aria-pressed="false" data-filter="workshop">Мастер-классы</button><button aria-pressed="false" data-filter="movement">Командные игры</button></nav>
<section>''' + ''.join(cards) + '''</section></main>
<script>
const buttons=document.querySelectorAll('button')
function choose(kind){
 for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.filter===kind))
 for(const a of document.querySelectorAll('article'))a.hidden=!!kind&&a.dataset.kind!==kind
}
for(const b of buttons)b.onclick=()=>choose(b.dataset.filter)
addEventListener('hashchange',()=>{choose('');document.getElementById(location.hash.slice(1))?.scrollIntoView()})
</script></html>''')
