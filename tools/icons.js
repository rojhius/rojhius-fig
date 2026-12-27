const n=require('../node_modules/lucide-static/icon-nodes.json'),fs=require('fs');const o={};
for(const k in n)o[k]=n[k].map(([t,a])=>`<${t} ${Object.entries(a).filter(([q])=>q!=='key').map(([q,v])=>`${q}="${v}"`).join(' ')}/>`).join('');
fs.writeFileSync(__dirname+'/../app/lib/icons.js','/* Iconos Lucide, licencia ISC: ver licencias.txt */\nconst LU='+JSON.stringify(o)+';\n');
