"""Refresh descriptions only from existing pinned metadata. No additions or code execution."""
import json
from pathlib import Path
import sys
from build import OUT, read, put, check

def update(folder):
    library = OUT/'library'
    ed=json.loads(read(library/'education.json'))
    og=json.loads(read(library/'opengame.json'))
    original=json.loads(read(folder/'edu.json'))
    bypath={s['path']:s for s in original['skills']}
    check(len(bypath)==len(ed['skills']), 'method revision')
    for row in ed['skills']:
        src=bypath[row[3]]
        check(src['name']==row[1] and src['domain']==row[0] and src['description'],row[1])
        row[6:]=[src['description'],src.get('chains_with',[])]
    for row in og['games']:
        src=json.loads(read(folder/'games'/(row[0]+'.json')))
        check(src['id']==row[0] and src['title']==row[1],row[0])
        ru=src.get('i18n',{}).get('ru',{})
        row[6:]=[ru.get('title') or row[1],ru.get('description') or src['description']]
        check(row[7].strip(),row[0])
    for name,obj in [('education',ed),('opengame',og)]:
        put('library/'+name+'.json',json.dumps(obj,ensure_ascii=False,indent=1))
    print('Descriptions and tags imported',len(ed['skills']),len(og['games']))

if __name__=='__main__':
    update(Path(sys.argv[1]))
