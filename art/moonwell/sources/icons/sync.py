"""Optional. Refresh the local glyph snapshot from the source game."""
import json, re, sys
from pathlib import Path

def extract(repo):
    src=repo/'src'
    paths=dict(re.findall(r"(\w+):\s*'(M[^']+)'",(src/'icons.js').read_text()))
    glyphs={k:(col,paths.get(path,path)) for k,col,path in re.findall(
        r"(\w+):\s*\[\s*'(#\w+)',\s*'([^']+)'",(src/'modUI.js').read_text())}
    mods=[]
    for tier,chunk in re.findall(r"(normal|rare|unique): \[(.*?)\n  \],",(src/'modifiers.js').read_text(),re.S):
        for key,name,rank,desc in re.findall(
                r"\[\s*'(\w+)',\s*'([^']+)',\s*(\d+),\s*'([^']+)'",chunk):
            col,path=glyphs[key]
            mods.append(dict(id=key,name=name,rank=int(rank),description=desc,tier=tier,color=col,path=path))
    assert len(mods)==34
    weapons=[]
    names=dict(hero='Orin',ranger='Briar',knightess='Valka',kitsune='Yuzu',tempest='Raik')
    for obj in re.findall(r"  \{\n    id:.*?\n  \},",(src/'weapons.js').read_text(),re.S):
        row=dict(re.findall(r"(\w+):\s*'([^']+)'",obj))
        row['hero']=names[row['hero']]
        row['tier']='weapon'
        weapons.append(row)
    assert len(weapons)==15
    return mods+weapons

if __name__=='__main__':
    rows=extract(Path(sys.argv[1]))
    Path(__file__).with_name('symbols.json').write_text(json.dumps(rows,indent=2)+'\n')
