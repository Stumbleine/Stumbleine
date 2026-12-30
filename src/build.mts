import sharp from 'sharp'
import {readFileSync,writeFileSync} from 'node:fs'
const p=JSON.parse(readFileSync('profile.json','utf8'))
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const online=process.argv.includes('--refresh')
async function get(url:string){
 const res=await fetch(url)
 if(!res.ok) throw Error(url+' '+res.status)
 return res
}
const api='https://api.github.com/users/'+encodeURIComponent(p.user)
const account=online?await (await get(api)).json():null
if(account)writeFileSync('assets/avatar.png',Buffer.from(await (await get(account.avatar_url)).arrayBuffer()))
const text=(x:number,y:number,size:number,s:string,color='#edf2ff',extra='')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${extra}>${esc(String(s))}</text>`
if(online){
const pixels=await sharp('assets/avatar.png').resize(84,84).removeAlpha().raw().toBuffer()
let dots=''
for(let i=0;i<84*84;i++){
 const x=i%84-41.5,y=Math.floor(i/84)-41.5
 const [r,g,b]=pixels.subarray(i*3,i*3+3)
 const light=(r+g+b)/765
 if(light<.07||Math.hypot(x,y)>41.8)continue
 dots+='<circle cx="'+(x*5)+'" cy="'+(y*5)+'" r="'+(.5+2.1*light).toFixed(1)+'" fill="rgb('+[r,g,b].map(v=>Math.min(255,Math.round(v*1.14+25))).join(',')+')"/>'
}
const metrics=account?[['PUBLIC REPOS',account.public_repos],['FOLLOWERS',account.followers],['PUBLIC GISTS',account.public_gists]]:p.stack.map((s:string,i:number)=>['TECH  /  0'+(i+1),s])
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 590" width="1200" height="590" font-family="Consolas,monospace">
<title>${esc(p.name.join(' '))} · ${esc(p.user)}</title>
<defs>
<pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#161e30"/></pattern>
<radialGradient id="halo"><stop stop-color="#312b20"/><stop offset="1" stop-color="#0a0e19"/></radialGradient>
<pattern id="mesh" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#8796af"/><circle cx="2" cy="2" r="1.65" fill="#fff"/></pattern>
</defs>
<style>@keyframes orbit{to{transform:rotate(360deg)}}.ring{animation:orbit 38s linear infinite}.reverse{animation:orbit 58s linear infinite reverse}@media(prefers-reduced-motion:reduce){circle{animation:none!important}}</style>
<rect width="1200" height="590" rx="28" fill="#0a0e19"/>
<circle cx="920" cy="242" r="240" fill="url(#halo)"/>
<rect width="1200" height="590" rx="28" fill="url(#grid)"/>
<rect x="1" y="1" width="1198" height="588" rx="28" stroke="#514837" fill="none"/>
<g transform="translate(920 242)">
<circle class="ring" r="217" stroke="#e8bf64" stroke-dasharray="164 36 8 474" fill="none"/>
<circle class="reverse" r="224" stroke="#a595ed" stroke-dasharray="84 24 220 376" fill="none"/>
${dots}</g>
${text(54,60,17,'@'+p.user,'#9aaac6')}
${text(54,153,17,"HELLO, WORLD. I'M",'#ffe174','letter-spacing="4"')}
${p.name.map((s:string,i:number)=>text(50,240+i*72,Math.min(56,Math.floor(960/s.length)),s,'url(#mesh)','font-weight="bold"')).join('')}
${text(54,403,22,account?p.stack.join(' / '):'Software Developer')}
<path d="M54 482H1146" stroke="#30394c"/>
${metrics.map(([label,value],i)=>text(54+i*377,520,14,label,'#9aaac6','letter-spacing="2"')+text(54+i*377,560,26,value)+ '<circle cx="'+(375+i*377)+'" cy="515" r="3" fill="#ffe174"/>').join('')}
</svg>`
writeFileSync('assets/banner.svg',svg)
}

// Public GitHub data only
if(online){
 const repos:any[]=[]
 for(let page=1;;page++){
  const batch=await (await get(api+'/repos?sort=pushed&per_page=100&page='+page)).json()
  repos.push(...batch.filter(r=>!r.fork && r.name.toLowerCase()!==p.user.toLowerCase()))
  if(batch.length<100)break
 }
 const html=await (await get('https://github.com/users/'+p.user+'/contributions')).text()
 const days=[...html.matchAll(/<td\b[^>]*data-date="([\d-]+)"[^>]*data-level="([0-4])"[^>]*>/g)].map(m=>[m[1],+m[2]] as const).sort((a,b)=>a[0].localeCompare(b[0]))
 if(days.length<350)throw Error('Incomplete GitHub calendar')
 writeFileSync('assets/public.json',JSON.stringify({days,repos:repos.map(({name,language,pushed_at,archived})=>({name,language,pushed_at,archived}))}))
}
const {days,repos}=JSON.parse(readFileSync('assets/public.json','utf8'))
const langs=repos.map(r=>r.language).filter(Boolean)
const groups=Object.entries(Object.groupBy(langs,String)).sort((a,b)=>b[1].length-a[1].length)
const palette=['#edd176','#baa3ff','#80d8cc','#ee9974','#83bfff','#e39fc3','#b9d387']
function panel(file:string,h:number,content:string){
 writeFileSync('assets/'+file+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 ${h}" width="1200" height="${h}" font-family="Consolas,monospace"><rect width="1200" height="${h}" rx="24" fill="#0a0e19"/>${content}</svg>`)
}
let offset=48
let bars=text(48,51,22,'PRIMARY LANGUAGE  /  '+langs.length+' PUBLIC REPOSITORIES','#b0bed7')
groups.forEach(([lang,list],i)=>{
 const ratio=list.length/langs.length,w=1104*ratio,c=palette[i%7],x=48+i%3*378,y=156+Math.floor(i/3)*50
 bars+=`<rect x="${offset}" y="80" width="${Math.max(1,w-3)}" height="21" fill="${c}"/>`+text(x,y,24,lang,c)+text(x+202,y,23,(ratio*100).toFixed(1)+'%')
 offset+=w
})
panel('languages',150+50*Math.ceil(groups.length/3),bars)
const shades=['#20293c','#534970','#8973b5','#c5a2fa','#ffe174']
const first=new Date(days[0][0]).getUTCDay()
const step=1092/Math.ceil((first+days.length)/7)
let dotsMap=''
days.forEach(([date,level],i)=>{
 const x=51+Math.floor((first+i)/7)*step,y=85+(first+i)%7*21
 if(date.endsWith('-01')&&i<days.length-9)dotsMap+=text(x-6,48,21,new Date(date).toLocaleString('en',{month:'short',timeZone:'UTC'}),'#bbc7dc')
 dotsMap+=`<circle cx="${x}" cy="${y}" r="7.8" fill="${shades[level]}"><title>${date}</title></circle>`
})
panel('activity',290,dotsMap+text(46,260,21,days[0][0]+'  /  '+days.at(-1)[0],'#abbad2')+text(860,260,20,'Less')+shades.map((c,i)=>`<circle cx="${940+i*26}" cy="253" r="9" fill="${c}"/>`).join('')+text(1080,260,20,'More'))
const chosen=p.projects.length?p.projects.map(name=>{
 const repo=repos.find(r=>r.name===name)
 if(!repo)throw Error('Unknown public repository: '+name)
 return repo
}):repos.filter(r=>!r.archived&&r.language).slice(0,3)
const jobs=[
 ['Feb 2026','Present','Senior Frontend Developer','New Vision Data','Built RFID management tools with React and TypeScript.','Migrated analytics dashboards from Vue 2 to Vue 3.'],
 ['Feb 2025','Jan 2026','Lead Frontend Developer','New Vision Data','Led React development for administrative applications.','Coordinated frontend, backend and mobile teams.'],
 ['Oct 2022','Jul 2024','Full Stack Developer','AssureSoft S.R.L.','Built e-commerce and video features for web and mobile.','Improved performance through profiling and caching.'],
 ['Feb 2022','Jan 2023','Full Stack Developer','Higher University of San Simon','Helped build a platform serving over 75,000 students.','Developed reporting tools and real-time notifications.']
]
const gold='#ffe174', violet='#baa3ff', muted='#b2c0dc'
const bold='font-weight="bold"'
function surface(h:number){
 return `<defs><pattern id="mesh" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#161e30"/></pattern></defs><rect x="1" y="1" width="1198" height="${h-2}" rx="24" fill="url(#mesh)" stroke="#514837"/>`
}
panel('experience',886,surface(886)+'<path d="M238 68V710" stroke="#645e86" stroke-width="2"/>'+jobs.map(([start,end,role,company,a,b],i)=>{
 const y=68+i*214,c=i?violet:gold
 return `<circle cx="238" cy="${y}" r="16" fill="#0a0e19" stroke="${c}"/><circle cx="238" cy="${y}" r="7" fill="${c}"/>`+
 text(46,y+7,24,end,c,bold)+text(46,y+44,23,start,muted)+
 text(294,y+10,35,role,'#f4f6ff',bold)+text(294,y+54,27,company,c)+
 text(294,y+99,24,a,muted)+text(294,y+134,24,b,muted)
}).join(''))
const details=new Map([
 ['lexa',['Lexa','TypeScript · Browser extension','Highlights English verb groups as you read.','I have been reading  /  Present perfect continuous']],
 ['criswaves-pfolio',['Criswaves Portfolio','React · TypeScript · Material UI','A personal portfolio with tabbed navigation.','Explore work experience, projects and contact details.']],
 ['iatest',['IA Test','PHP · React','Suggests headlines with AI.','A React interface connects to a PHP backend.']]
])
const icons=[
 'M-48 -33Q-20 -40 0 -23Q20 -40 48 -33V33Q20 26 0 43Q-20 26 -48 33Z M0 -23V43 M-34 -14L-15 -10 M15 -10L34 -14',
 'M-48 -34H48V34H-48Z M-48 -14H48 M-32 2H-12V19H-32Z M4 2H32 M4 17H23',
 'M-46 -34H46V23H-3L-24 42V23H-46Z M-28 -14H28 M-28 3H10',
 'M-20 -22L-42 0L-20 22 M20 -22L42 0L20 22 M10 -34L-10 34'
]
const cards=chosen.map((r,i)=>{
 const [title,stack,a,b]=details.get(r.name)??[r.name,r.language||'Public repository','Latest push · '+r.pushed_at.slice(0,10),'View source and documentation on GitHub.']
 const idx=[...details.keys()].indexOf(r.name)
 const c=[gold,violet,'#80d8cc'][i%3]
 const id='project-'+(i+1)
 panel(id,262,surface(262)+`<g transform="translate(136 131)" fill="none" stroke="${c}"><circle r="93" stroke-dasharray="150 25 75 42"/><circle r="83" opacity=".4" stroke-dasharray="2 7"/><path d="${icons[idx<0?3:idx]}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M1110 80l44 -44m-37 0h37v37" fill="none" stroke="${c}" stroke-width="4"/>`+
 text(276,62,Math.min(39,1220/title.length),title,'#f4f6ff',bold)+text(276,109,24,stack,c)+text(276,166,26,a)+text(276,210,24,b,muted))
 return `<a href="https://github.com/${p.user}/${r.name}"><img width="100%" src="assets/${id}.svg" alt="${esc([title,stack,a,b].join(' — ')).replaceAll('"','&quot;')}"></a>`
}).join('\n\n')

const body=`<img src="assets/banner.svg" width="100%" alt="Cristhian Mercado Cespedes · Stumbleine">

<h2>Professional experience</h2>
<img src="assets/experience.svg" width="100%" alt="${jobs.map(j=>j.join(' · ')).join(' | ')}">

<h2>${p.projects.length?'Featured':'Recently updated'} projects</h2>

${cards}

<h2>Technology mix</h2>
<p>Each public repository counts once by primary language. Excludes forks, this profile and repositories without a detected language.</p>
<img src="assets/languages.svg" width="100%" alt="${groups.map(([l,v])=>esc(l)+' '+v.length).join(', ')}">

<h2>Contributions</h2>
<a href="https://github.com/${p.user}"><img src="assets/activity.svg" width="100%" alt="GitHub activity by day over the last year"></a>

`
writeFileSync('README.md',body)
writeFileSync('preview.html','<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Stumbleine</title><style>body{background:#0d1117;color:#e6edf3;font:17px/1.6 system-ui;max-width:940px;margin:4% auto;padding:18px}h2{border-bottom:1px solid #30363d;padding-bottom:8px}a{color:#9acaff}li{margin:8px}blockquote{border-left:3px solid #9981dd;padding:16px;background:#161b22;margin:0}blockquote strong{color:#ffe174}</style>'+body)
console.log(days.length,langs.length,chosen.map(r=>r.name))
