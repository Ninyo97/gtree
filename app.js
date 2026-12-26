{
const $=id=>document.getElementById(id), TAU=Math.PI*2, NS='http://www.w3.org/2000/svg';
const still=matchMedia('(prefers-reduced-motion:reduce)');
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};

// Read the starting tree from tree.js
const base=[], stack=[];
for(const line of window.FAMILY.split('\n')){
  if(!line.trim())continue;
  const depth=Math.min(Math.floor(line.search(/\S/)/2),stack.length);
  const people=line.trim().split(/\s*\+\s*/).map(s=>{
    if(s==='?')return{gu:'',hi:'',en:'',unsure:true};
    const unsure=s.endsWith('?');if(unsure)s=s.slice(0,-1).trim();
    const m=s.match(/^(.*?)\s*\((.*)\)$/), gu=m?m[1]:s;
    return{gu,hi:Names.guToHi(gu),en:m?m[2]:'',unsure};
  });
  const up=depth?stack[depth-1]:null, n={people,parent:up?.id||null,count:0};
  n.id=up?`${up.id}-${++up.count}`:'1';
  stack.length=depth;stack.push(n);base.push(n);
}

// Replay every visitor's change on top of it. Changes are only ever added, so all can be undone.
let changes={}, log=[], nodes=[], root, byId=new Map(), known=new Map();
const clean=list=>Object.values(list||{}).filter(Boolean).slice(0,6).map(p=>({gu:String(p.gu||''),hi:String(p.hi||''),en:String(p.en||''),unsure:!!p.unsure}));
function build(){
  const all=new Map(base.map((n,i)=>[n.id,{id:n.id,people:n.people,up:n.parent,seq:i,gone:false}]));
  const under=(id,top)=>{for(let n=all.get(id);n;n=all.get(n.up))if(n.id===top)return true;return false};
  log=[];
  for(const [key,c] of Object.entries(changes).sort(([a,x],[b,y])=>x.at-y.at||(a<b?-1:1))){
    const n=all.get(c.id), e={key,...c};
    if(c.op==='add'){
      const people=clean(c.people);if(n||!all.has(c.parent)||!people.length)continue;
      all.set(c.id,{id:c.id,people,up:c.parent,seq:all.size,gone:false});e.now=people;e.undo={op:'del',id:c.id};
    }else if(!n)continue;
    else if(c.op==='set'){const people=clean(c.people);if(!people.length)continue;e.was=n.people;e.now=n.people=people;e.undo={op:'set',id:c.id,people:e.was}}
    else if(c.op==='move'){if(!n.up||!all.has(c.parent)||under(c.parent,c.id))continue;e.now=n.people;e.undo={op:'move',id:c.id,parent:n.up};n.up=c.parent}
    else if(c.op==='del'){if(!n.up||n.gone)continue;n.gone=true;e.now=n.people;e.undo={op:'restore',id:c.id}}
    else if(c.op==='restore'){if(!n.gone)continue;n.gone=false;e.now=n.people;e.undo={op:'del',id:c.id}}
    else continue;
    if(c.parent)e.place=all.get(c.parent).people;
    log.push(e);
  }
  const kids=new Map();
  for(const n of [...all.values()].sort((a,b)=>a.seq-b.seq))if(n.up&&!n.gone)kids.set(n.up,[...(kids.get(n.up)||[]),n]);
  nodes=[];
  const grow=(raw,parent,depth)=>{const n={id:raw.id,people:raw.people,parent,depth,kids:[]};nodes.push(n);n.kids=(kids.get(raw.id)||[]).map(k=>grow(k,n,depth+1));n.kids.forEach((k,i)=>k.i=i);return n};
  root=grow(all.get('1'),null,0);byId=new Map(nodes.map(n=>[n.id,n]));
  known=new Map();
  for(const n of nodes)for(const p of n.people){const e=p.en.toLowerCase().split(/\s+/),g=p.gu.split(/\s+/);if(p.en&&p.gu&&e.length===g.length)e.forEach((w,i)=>{known.set(w,g[i]);if(!known.has(Names.sound(w)))known.set(Names.sound(w),g[i])})}
  weigh(root);place(root,0,1);wedges();
}
const weigh=n=>{n.s=n.kids.reduce((s,k)=>s+weigh(k),0);return n.w=Math.max(n.s,1,n.people.length*.85)};
const place=(n,a,b)=>{n.a=a;n.b=b;let x=a;for(const k of n.kids){const y=x+(b-a)*k.w/n.s;place(k,x,y);x=y}};
const height=n=>n.kids.length?1+Math.max(...n.kids.map(height)):0;
const within=(n,top)=>{for(;n;n=n.parent)if(n===top)return true;return false};

let lang='gu', focus, sel, view={a:0,b:1,d:0,h:1}, raf=0;
try{const l=localStorage.getItem('lang');if(TEXT[l])lang=l}catch{}
const t=key=>TEXT[lang][key];
const best=(p,l)=>p[l]||p.gu||p.hi||p.en;
const nm=(p,l=lang)=>best(p,l)?best(p,l)+(p.unsure?' ?':''):'?';
const names=(people,l=lang)=>people.map(p=>nm(p,l)).join(` ${TEXT[l].and} `);
const title=(n,l=lang)=>names(n.people,l);

// Every branch keeps one colour, which the theme supplies as --b0 to --b5
const branch=n=>{let x=n;while(x.depth>1)x=x.parent;return x.depth?root.kids.indexOf(x)%6:0};
const dress=(g,n)=>{g.setAttribute('class',`n d${Math.min(n.depth,4)}`);g.style.setProperty('--c',`var(--b${branch(n)})`);g.setAttribute('role','button');g.setAttribute('tabindex','0')};

const ctx=document.createElement('canvas').getContext('2d');let widths=new Map();
const width=s=>{if(!widths.has(s)){ctx.font='600 100px Inter,"Noto Sans Gujarati","Noto Sans Devanagari",sans-serif';widths.set(s,ctx.measureText(s).width/100)}return widths.get(s)};

const svg=$('wheel');
function wedges(){
svg.replaceChildren();
for(const n of nodes){
  const g=document.createElementNS(NS,'g');n.g=g;
  n.p=g.appendChild(document.createElementNS(NS,'path'));
  n.t=g.appendChild(document.createElementNS(NS,'text'));
  dress(g,n);
  const go=()=>open(n===focus&&n.parent?n.parent:n);
  g.addEventListener('click',go);
  g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}});
  svg.append(g);
}
boxes();
}
const R=492, pt=(r,t)=>`${r*Math.sin(t)} ${-r*Math.cos(t)}`;
function sector(r0,r1,a,b){
  if(b-a>TAU-1e-4){const ring=r=>`M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}Z`;return ring(r1)+(r0>0?ring(r0):'')}
  const big=b-a>Math.PI?1:0;
  return `M${pt(r0,a)}L${pt(r1,a)}A${r1} ${r1} 0 ${big} 1 ${pt(r1,b)}L${pt(r0,b)}A${r0} ${r0} 0 ${big} 0 ${pt(r0,a)}Z`;
}
function lines(n){
  if(n.depth)return n.people.map(p=>nm(p));
  return n.people.map(p=>nm(p).split(' ')[0]);
}
function draw(){
  const hub=view.h<.5?R*.8:R*.27, ring=(R-hub)/Math.max(view.h,1), k=1/(view.b-view.a);
  const rad=d=>d<=0?0:Math.min(R,hub+(d-1)*ring);
  for(const n of nodes){
    const d=n.depth-view.d, r0=rad(d), r1=rad(d+1);
    const a=Math.max(0,Math.min(1,(n.a-view.a)*k))*TAU-Math.PI/2, b=Math.max(0,Math.min(1,(n.b-view.a)*k))*TAU-Math.PI/2;
    const show=b-a>.002&&r1-r0>2&&d>-1;
    n.g.style.display=show?'':'none';if(!show)continue;
    n.p.setAttribute('d',sector(r0,r1,a,b));n.p.setAttribute('fill-rule','evenodd');
    const ls=lines(n), w=Math.max(...ls.map(width)), rows=ls.length*1.15, m=(a+b)/2;
    let size,tf;
    if(r0<1){size=Math.min(r1*1.5/w,r1*1.1/rows,54);tf=''}
    else{
      const rm=(r0+r1)/2, band=(r1-r0)*.86, span=Math.min(b-a,2.4);
      const chord=2*r0*Math.sin(Math.min(span,Math.PI)/2)*.95;
      const along=Math.min(chord/w,band*.9/rows,27), out=Math.min(band/w,(b-a)*r0*.92/rows,27);
      const deg=m*180/Math.PI, x=rm*Math.sin(m), y=-rm*Math.cos(m);
      let rot=along>=out*.9?deg:deg-90;
      rot=((rot+180)%360+360)%360-180;
      if(rot>90.01)rot-=180;else if(rot<-90.01)rot+=180;
      size=Math.max(along>=out*.9?along:out,1);tf=`translate(${x} ${y}) rotate(${rot})`;
    }
    n.t.setAttribute('transform',tf);n.t.setAttribute('font-size',size);
    const key=ls.join('|');
    if(n.key!==key){n.key=key;n.t.replaceChildren(...ls.map(s=>{const t=document.createElementNS(NS,'tspan');t.textContent=s;return t}))}
    [...n.t.children].forEach((t,i)=>{t.setAttribute('x',0);t.setAttribute('y',(i-(ls.length-1)/2)*size*1.15)});
  }
}
function mark(){
  for(const n of nodes){
    const off=sel!==root&&!within(sel,n)&&!within(n,sel), wheelOff=sel!==focus&&!within(sel,n)&&!within(n,sel);
    n.g.classList.toggle('sel',n===sel&&n!==focus);n.g.classList.toggle('dim',wheelOff);
    n.e.classList.toggle('sel',n===sel);n.e.classList.toggle('dim',off);
    n.l.classList.toggle('dim',off);n.l.classList.toggle('hot',sel!==root&&within(sel,n));
    n.g.setAttribute('aria-label',title(n)+(n===focus&&n.parent?', '+t('back'):''));
    n.e.setAttribute('aria-label',title(n));
  }
}
function move(glide){
  const from={...view}, to={a:focus.a,b:focus.b,d:focus.depth,h:height(focus)}, start=performance.now();
  cancelAnimationFrame(raf);
  const step=now=>{
    const x=still.matches||!glide?1:Math.min(1,Math.max(0,now-start)/600), e=x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
    for(const key in to)view[key]=from[key]+(to[key]-from[key])*e;
    draw();if(x<1)raf=requestAnimationFrame(step);
  };
  step(start);
}
function open(n,push=true,glide=true){
  sel=n;focus=n.kids.length?n:n.parent||n;
  let grew=false;for(let x=n.parent;x;x=x.parent)if(!opened.has(x.id)){opened.add(x.id);grew=true}
  picked=push||n!==root;mark();info();paint(glide,grew||!isTree());bar();
  if(push)history.pushState(null,'',n===root?location.pathname+location.search:'#'+n.id);
}

// ---- The canvas: five views that share the same boxes, so they glide from one to the next
const VIEWS={
  tree:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  side:'M9 9h6v6H9zM2 4h4v4H2zM2 16h4v4H2zM18 4h4v4h-4zM18 16h4v4h-4zM6 6l3 4M6 18l3-4M18 6l-3 4M18 18l-3-4',
  wheel:'M12 3a9 9 0 1 0 .01 0M12 9a3 3 0 1 0 .01 0M12 3v6M12 15v6M3 12h6M15 12h6',
  galaxy:'M12 10a2 2 0 1 0 .01 0M4 4l6 6M20 5l-6 5M5 20l5-6M20 19l-6-5M12 3v7',
  bubbles:'M12 2.5a9.5 9.5 0 1 0 .01 0M9 7a3.5 3.5 0 1 0 .01 0M15.500 12a3 3 0 1 0 .01 0',
  rows:'M3 4h18M3 10h5M11 10h5M19 10h2M3 16h3M9 16h3M15 16h3M3 21h18',
  list:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1'};
const stage=$('stage'), canvas=$('canvas'), cam=$('cam'), linkLayer=$('links'), boxLayer=$('boxes'), tipLayer=$('tips'), extra=$('extra'), pop=$('pop');
const phone=matchMedia('(max-width:760px)');
let mode='tree', opened=new Set(), camera={x:0,y:0,k:1}, now=new Map(), spots=new Map(), anim=0, dragged=false, picked=false, hot=null;
// How many levels are unfolded; null once someone folds a single branch by hand
let level=phone.matches?2:Infinity;
try{const v=localStorage.getItem('view');if(VIEWS[v])mode=v}catch{}
const isTree=()=>mode==='tree'||mode==='side';
const make=(tag,cls)=>{const e=document.createElementNS(NS,tag);if(cls)e.setAttribute('class',cls);return e};

// A second click or tap in the same spot edits, even if the view moved in between
let last=null;
stage.addEventListener('click',e=>{
  if(last&&ready&&!linking&&e.timeStamp-last.at<400&&Math.hypot(e.clientX-last.x,e.clientY-last.y)<25&&byId.has(last.id)){e.stopPropagation();e.preventDefault();const n=byId.get(last.id);last=null;edit(n)}
},true);
function boxes(){
  if(level!==null)opened=new Set(nodes.filter(n=>n.depth<level).map(n=>n.id));
  linkLayer.replaceChildren();boxLayer.replaceChildren();tipLayer.replaceChildren();
  for(const n of nodes){
    const colour=`var(--b${branch(n)})`, warm=e=>{if(e.pointerType!=='touch'&&!linking)heat(n.id)};
    n.l=make('g','link');n.l.style.setProperty('--c',colour);
    n.l.append(make('path','wide'),make('path'));linkLayer.append(n.l);
    n.l.addEventListener('pointerenter',warm);n.l.addEventListener('click',e=>{if(!dragged&&!linking&&ready){e.stopPropagation();heat(n.id)}});
    const g=n.e=make('g');dress(g,n);
    n.r=make('rect','shape');n.x=make('text');g.append(n.r,n.x);n.said='';
    n.m=make('g','fold');n.m.append(make('rect'),make('text'));g.append(n.m);
    n.m.addEventListener('click',e=>{if(dragged||linking)return;e.stopPropagation();fold(n)});
    g.addEventListener('click',e=>{if(dragged)return;if(linking){connect(n);return}last={id:n.id,at:e.timeStamp,x:e.clientX,y:e.clientY};open(n)});
    // With a mouse, a card can be dragged straight onto its new parent
    g.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='mouse'||e.button||!ready||linking||!n.parent||mode==='bubbles'||mode==='rows')return;
      e.stopPropagation();dragged=false;const stop=new AbortController(), o={signal:stop.signal};
      addEventListener('pointermove',m=>{if(Math.hypot(m.clientX-e.clientX,m.clientY-e.clientY)>8){stop.abort();dragged=true;grab(n.id,'source',e)}},o);
      addEventListener('pointerup',()=>stop.abort(),o)});
    g.addEventListener('pointerenter',warm);
    g.addEventListener('keydown',e=>{
      if(e.key==='Enter'){e.preventDefault();linking?connect(n):open(n)}
      if(e.key===' '){e.preventDefault();if(isTree()&&n.kids.length)fold(n);else open(n)}});
    g.addEventListener('focus',()=>{if(g.matches(':focus-visible'))see(n)});
    boxLayer.append(g);
    n.tips=n.parent?['source','target'].map(end=>{
      const g=make('g','tip');g.style.setProperty('--c',colour);
      const hit=make('circle','hit'), dot=make('circle');hit.setAttribute('r',15);dot.setAttribute('r',6);g.append(hit,dot);
      g.addEventListener('pointerdown',e=>{if(!e.button){e.stopPropagation();e.preventDefault();grab(n.id,end,e)}});
      g.addEventListener('click',e=>e.stopPropagation());
      tipLayer.append(g);return g}):[];
  }
}
// Show the grab dots on one link at a time, so the tree stays uncluttered
function heat(id){hot=id;for(const n of nodes){const on=n.id===hot||picked&&n===sel;n.tips.forEach(g=>g.classList.toggle('on',on));n.l.classList.toggle('lit',on)}}

const FS=15, LH=20;
const card=n=>{const ls=n.people.map(p=>nm(p));return{ls,w:Math.max(46,Math.max(...ls.map(width))*FS+24+(n.kids.length&&isTree()?8:0)),h:mode==='side'?ls.length*18+7:ls.length*LH+12}};
const shown=n=>opened.has(n.id)?n.kids:[];

// ---- Folding
function refold(){picked=false;sel=root;mark();info();paint(true,true);bar()}
function fold(n){level=null;opened.has(n.id)?opened.delete(n.id):opened.add(n.id);if(picked&&!shownNow(sel)){picked=false;sel=root;mark()}paint(true,true);bar()}
const shownNow=n=>{for(let p=n.parent;p;p=p.parent)if(!opened.has(p.id))return false;return true};
const parents=()=>nodes.filter(n=>n.kids.length);
const firstShut=()=>Math.min(...parents().filter(n=>!opened.has(n.id)).map(n=>n.depth));
const lastOpen=()=>Math.max(0,...parents().filter(n=>opened.has(n.id)&&shownNow(n)).map(n=>n.depth));
const setLevel=l=>{level=l;opened=new Set(nodes.filter(n=>n.depth<l).map(n=>n.id));refold()};
$('openall').onclick=()=>setLevel(Infinity);
$('shutall').onclick=()=>setLevel(1);
$('open1').onclick=()=>setLevel(firstShut()+1);
$('shut1').onclick=()=>setLevel(Math.max(1,lastOpen()));
function bar(){const all=firstShut()===Infinity, none=lastOpen()===0;$('openall').disabled=$('open1').disabled=all;$('shutall').disabled=$('shut1').disabled=none}

// ---- Fitting the tree on one page.
// Every branch can be drawn in many shapes: its children side by side, in one stack, or in several columns of stacks.
// We keep only the shapes where nothing else is both narrower and shorter, build up from the youngest, then pick the best fit for the screen.
const GAPX=14, GAPY=9, INDENT=20, BUS=26;
function trim(list){
  list.sort((a,b)=>a.w-b.w||a.h-b.h);const keep=[];let low=Infinity;
  for(const x of list)if(x.h<low-.5){keep.push(x);low=x.h}
  if(keep.length<=18)return keep;
  return Array.from({length:18},(_,i)=>keep[Math.round(i*(keep.length-1)/17)]);
}
function groups(ks,row){
  const n=ks.length, best=[[{w:-GAPX,h:0,cols:[]}]];
  for(let end=1;end<=n;end++){
    let out=[], stack=null;
    for(let from=end-1;from>=(row?end-1:0);from--){
      // children from..end-1 as one column
      stack=trim(stack?ks[from].flatMap(a=>stack.map(b=>({w:Math.max(a.w,b.w),h:a.h+GAPY+b.h,items:[a,...b.items]}))):ks[from].map(a=>({w:a.w,h:a.h,items:[a]})));
      for(const b of best[from])for(const s of stack){const pad=s.items.length>1?INDENT:0;out.push({w:b.w+GAPX+s.w+pad,h:Math.max(b.h,s.h),cols:[...b.cols,s]})}
      if(out.length>1500)out=trim(out);
    }
    best.push(trim(out));
  }
  return best[n];
}
function shapes(n,row){
  const c=card(n), ks=shown(n);
  if(!ks.length)return[{n,c,w:c.w,h:c.h}];
  return trim(groups(ks.map(k=>shapes(k)),row).map(g=>{
    const one=g.cols.length===1&&g.cols[0].items.length>1;   // a single stack hangs from the card's left side
    return{n,c,g,one,w:Math.max(c.w,g.w),h:c.h+(one?GAPY+3:BUS)+g.h}}));
}
function placeShape(s,x,y,put,link){
  const {n,c,g,one}=s, cx=one||!g?x+c.w/2:x+s.w/2;put(n,cx,y+c.h/2,{...c,...link});
  if(!g)return;
  let gx=one?x:x+(s.w-g.w)/2;const top=y+c.h+(one?GAPY+3:BUS), bus=y+c.h+BUS/2;
  for(const col of g.cols){
    const many=col.items.length>1;let yy=top;
    for(const k of col.items){placeShape(k,gx+(many?INDENT:0),yy,put,{route:one?2:many?1:0,lx:gx+8,ly:bus});yy+=k.h+GAPY}
    gx+=col.w+(many?INDENT:0)+GAPX;
  }
}

const LAYOUT={
  tree(put){
    const a=space(), all=shapes(root), scale=s=>Math.min(a.w/s.w,a.h/s.h), fit=l=>l.reduce((x,y)=>Math.min(scale(y),1.15)>Math.min(scale(x),1.15)+.005?y:x);
    let best=fit(all);
    // Main branches side by side read best, so accept slightly smaller text for that
    const tidy=fit(shapes(root,true));if(scale(tidy)>=.6&&Math.min(scale(tidy),1.15)>=.8*Math.min(scale(best),1.15))best=tidy;
    // On a small screen keep the names readable: fit the width and scroll down instead
    if(scale(best)<.6){const ok=all.filter(s=>a.w/s.w>=.72);best=ok.length?ok.reduce((x,y)=>y.h<x.h?y:x):all[0]}
    placeShape(best,0,0,put,{});
  },
  // The founders in the middle with branches on both sides
  side(put){
    const size=n=>{const ks=shown(n);return Math.max(card(n).h+5,ks.reduce((s,k)=>s+size(k),0))};
    const ks=shown(root), sum=ks.reduce((s,k)=>s+size(k),0);let cut=ks.length, gap=Infinity, run=0;
    if(!phone.matches)ks.forEach((k,i)=>{run+=size(k);if(Math.abs(sum-2*run)<gap){gap=Math.abs(sum-2*run);cut=i+1}});
    const rc=card(root);put(root,0,0,rc);
    for(const [dir,part] of [[1,ks.slice(0,cut)],[-1,ks.slice(cut)]]){
      const col=[];const walk=n=>{col[n.depth]=Math.max(col[n.depth]||0,card(n).w);shown(n).forEach(walk)};part.forEach(walk);
      const start=[];let at=rc.w/2+46;for(let d=1;d<col.length;d++){start[d]=at;at+=col[d]+46}
      let y=-part.reduce((s,k)=>s+size(k),0)/2;
      const go=n=>{const c=card(n), k=shown(n), room=size(n);let my;
        if(k.length){const inner=k.reduce((s,q)=>s+size(q),0), y0=y;y+=(room-inner)/2;const ys=k.map(go);my=(ys[0]+ys[ys.length-1])/2;y=y0+room}else{my=y+room/2;y+=room}
        put(n,dir*(start[n.depth]+c.w/2),my,{...c,dir});return my};
      part.forEach(go);
    }
  },
  galaxy(put){
    const R=[0,150,265,400,535];
    for(const n of nodes){
      const a=(n.a+n.b)/2*TAU-Math.PI/2, r=R[n.depth]??535+135*(n.depth-4), x=r*Math.sin(a), y=-r*Math.cos(a);
      if(n.depth<2){const c=card(n);if(!n.depth)c.ls=lines(n),c.w=c.h=124;put(n,x,y,{...c,r:c.h/2});continue}
      const size=n.depth>3?21:18, ls=lines(n), w=Math.max(...ls.map(width))*size, d=[0,0,22,16,12][Math.min(n.depth,4)], flip=Math.sin(a)<0, out=d/2+8+w/2;
      put(n,x,y,{ls,w:d,h:d,r:d/2,free:true,size,rot:a*180/Math.PI-90+(flip?180:0),tx:out*Math.sin(a),ty:-out*Math.cos(a)});
    }
  },
  bubbles(put){
    const data=n=>({n,children:n.kids.length?[{label:n},...n.kids.map(data)]:undefined});
    const h=d3.hierarchy(data(root)).sum(d=>d.children?0:d.label?[14,7,3,2][d.label.depth]||1.5:1);
    h.sort((a,b)=>b.value-a.value);d3.pack().size([1500,1500]).padding(d=>d.depth?6:14)(h);
    h.each(d=>{const n=d.data.n;if(!n)return;
      const name=d.children?.find(k=>k.data.label)||d, ls=lines(n), w=Math.max(...ls.map(width));
      put(n,d.x,d.y,{ls,w:d.r*2,h:d.r*2,r:d.r,tx:name.x-d.x,ty:name.y-d.y,size:Math.min(name.r*1.75/w,name.r*1.5/ls.length/1.2,60),bubble:true});
    });
  },
  rows(put,say){
    const W=Math.max(700,Math.min(1500,space().w*1.05));let y=0;
    for(let d=0;d<=height(root);d++){
      const all=nodes.filter(n=>n.depth===d);say(0,y,t('gen')+' '+(d+1));y+=26;
      let x=0, tall=0;
      for(const n of all){const c=card(n);if(x&&x+c.w>W){x=0;y+=tall+12;tall=0}put(n,x+c.w/2,y+c.h/2,c);x+=c.w+12;tall=Math.max(tall,c.h)}
      y+=tall+44;
    }
  }
};
// The part of the stage that the floating buttons don't cover
function space(){
  const top=isTree()?66:14, foot=14, side=phone.matches?10:22;
  return{x:side,y:top,w:stage.clientWidth-side*2,h:stage.clientHeight-top-foot};
}
function bounds(list){
  const b={x0:1e9,y0:1e9,x1:-1e9,y1:-1e9};
  for(const n of list){const s=spots.get(n.id);if(!s||!s.o)continue;
    const px=s.w/2+(s.free?Math.abs(s.tx)*2:0), py=s.h/2+(s.free?Math.abs(s.ty)*2:0);
    b.x0=Math.min(b.x0,s.x-px);b.x1=Math.max(b.x1,s.x+px);b.y0=Math.min(b.y0,s.y-py);b.y1=Math.max(b.y1,s.y+py)}
  return b;
}
function frame(list,whole){
  const {x0,y0,x1,y1}=bounds(list), a=space();if(x1<x0)return;
  let k=Math.min(a.w/(x1-x0),a.h/(y1-y0),mode==='bubbles'?4:1.15);
  if(!whole&&k<.6&&phone.matches&&(isTree()||mode==='rows')){k=Math.max(.62,Math.min(1,a.w/(x1-x0)));camera={k,x:a.x+a.w/2-(x0+x1)/2*k,y:a.y-y0*k};return}
  camera={k,x:a.x+a.w/2-(x0+x1)/2*k,y:a.y+a.h/2-(y0+y1)/2*k};
}
// Nudge the view just enough to bring someone on screen
function see(n){
  const s=spots.get(n.id), a=space(), c=camera;if(!s||!s.o)return;
  if(phone.matches)showPop();
  const h=phone.matches?a.h-(pop.hidden?0:pop.offsetHeight):a.h, l=(s.x-s.w/2)*c.k+c.x, r=(s.x+s.w/2)*c.k+c.x, t=(s.y-s.h/2)*c.k+c.y, b=(s.y+s.h/2)*c.k+c.y;
  if(l<a.x)c.x+=a.x-l;else if(r>a.x+a.w)c.x-=r-a.x-a.w;
  if(t<a.y)c.y+=a.y-t;else if(b>a.y+h)c.y-=b-a.y-h;
  aim();
}
function paint(glide=true,reframe=false){
  heat(hot);
  if(mode==='list'){showPop();return}
  if(mode==='wheel'){move(glide);showPop();return}
  spots=new Map();const says=[];
  LAYOUT[mode]((n,x,y,c)=>{
    spots.set(n.id,{x,y,w:c.w,h:c.h,r:c.r??12,tx:c.tx||0,ty:c.ty||0,rot:c.rot||0,size:c.size||FS,o:1,free:!!c.free,bubble:!!c.bubble,route:c.route??0,lx:c.lx??x,ly:c.ly??y,dir:c.dir||1});
    const key=c.ls.join('|');
    if(n.said!==key){n.said=key;n.x.replaceChildren(...c.ls.map(s=>{const e=make('tspan');e.textContent=s;return e}))}
  },(x,y,s)=>says.push([x,y,s]));
  for(const n of nodes)if(!spots.has(n.id)){let up=n.parent;while(!spots.has(up.id)||!spots.get(up.id).o)up=up.parent;spots.set(n.id,{...spots.get(up.id),o:0})}
  extra.replaceChildren(...says.map(([x,y,s])=>{const e=make('text');e.setAttribute('x',x);e.setAttribute('y',y+10);e.textContent=s;return e}));
  for(const n of nodes){
    const s=spots.get(n.id);n.e.classList.toggle('free',s.free);n.e.classList.toggle('bubble',s.bubble);
    const canFold=isTree()&&n.kids.length, says=opened.has(n.id)?'−':'+'+n.kids.length;
    n.m.style.display=canFold?'':'none';n.m.lastChild.textContent=says;n.m.classList.toggle('shut',canFold&&!opened.has(n.id));
    n.e.setAttribute('tabindex',s.o?'0':'-1');
    if(isTree()&&n.kids.length)n.e.setAttribute('aria-expanded',opened.has(n.id));else n.e.removeAttribute('aria-expanded');
  }
  const c0={...camera};
  if(reframe){frame(sel===root||isTree()||mode==='rows'?nodes:nodes.filter(n=>within(n,sel)||n===sel.parent&&mode!=='bubbles'),mode==='galaxy'||mode==='bubbles');}
  if(picked&&isTree())see(sel);
  const c1={...camera}, was=new Map(nodes.map(n=>{const s=spots.get(n.id);return[n.id,now.get(n.id)||{...(now.get(n.parent?.id)||s),o:0}]}));
  const start=performance.now(), still_=still.matches||!glide;cancelAnimationFrame(anim);
  const step=at=>{
    const x=still_?1:Math.min(1,Math.max(0,at-start)/550), e=1-Math.pow(1-x,3), mix=(a,b)=>a+(b-a)*e;
    now=new Map();
    for(const n of nodes){
      const a=was.get(n.id), b=spots.get(n.id), s={...b};
      for(const k of ['x','y','w','h','r','tx','ty','size','o','lx','ly'])s[k]=mix(a[k],b[k]);
      now.set(n.id,s);
    }
    for(const n of nodes)drawBox(n);
    for(const k in camera)camera[k]=mix(c0[k],c1[k]);aim();
    if(x<1)anim=requestAnimationFrame(step);
  };
  step(start);
}
function drawBox(n){
  const s=now.get(n.id), hide=s.o<.02;
  n.e.style.display=hide?'none':'';n.e.style.setProperty('--o',s.o);
  if(!hide){
    n.e.setAttribute('transform',`translate(${s.x} ${s.y})`);
    for(const [k,v] of [['x',-s.w/2],['y',-s.h/2],['width',s.w],['height',s.h],['rx',Math.min(s.r,s.w/2,s.h/2)]])n.r.setAttribute(k,v);
    const lh=s.size*1.32, fold=n.kids.length&&isTree();
    n.x.setAttribute('transform',`translate(${s.tx-(fold?4*s.dir:0)} ${s.ty}) rotate(${s.rot})`);n.x.setAttribute('font-size',s.size);
    [...n.x.children].forEach((e,i,all)=>{e.setAttribute('x',0);e.setAttribute('y',(i-(all.length-1)/2)*lh+s.size*.04)});
    if(fold){const w=n.m.lastChild.textContent.length>1?26:18;n.m.setAttribute('transform',`translate(${s.dir*s.w/2} 0)`);
      for(const [k,v] of [['x',-w/2],['y',-9],['width',w],['height',18],['rx',9]])n.m.firstChild.setAttribute(k,v)}
  }
  const p=n.parent&&now.get(n.parent.id), none=hide||!p||mode==='bubbles'||mode==='rows';
  n.l.style.display=none?'none':'';
  const tips=ready&&!none&&s.o>.95;
  for(const g of n.tips)g.style.display=tips?'':'none';
  if(none)return;
  n.l.style.setProperty('--o',s.o);
  let d, from, to;
  if(mode==='galaxy'){
    const cx=(p.x+s.x)/2+p.x*.12, cy=(p.y+s.y)/2+p.y*.12, on=u=>[(1-u)**2*p.x+2*u*(1-u)*cx+u*u*s.x,(1-u)**2*p.y+2*u*(1-u)*cy+u*u*s.y];
    d=`M${p.x} ${p.y}Q${cx} ${cy} ${s.x} ${s.y}`;from=on(n.depth<2?.46:.5);to=on(n.depth<2?.62:.82);
  }else if(mode==='side'){const g=s.dir, a=p.x+g*p.w/2, b=s.x-g*s.w/2, m=(a+b)/2;d=`M${a} ${p.y}C${m} ${p.y} ${m} ${s.y} ${b} ${s.y}`;from=[a+g*17,p.y+(s.y-p.y)*.13];to=[b,s.y]}
  else{
    const foot=p.y+p.h/2, left=s.x-s.w/2, head=s.y-s.h/2;
    const pts=s.route===2?[[s.lx,foot],[s.lx,s.y],[left,s.y]]:s.route===1?[[p.x,foot],[p.x,s.ly],[s.lx,s.ly],[s.lx,s.y],[left,s.y]]:[[p.x,foot],[p.x,s.ly],[s.x,s.ly],[s.x,head]];
    d=bend(pts);from=pts[0];to=pts[pts.length-1];
  }
  for(const e of n.l.children)e.setAttribute('d',d);n.ends={source:from,target:to};
  n.tips[0].setAttribute('transform',`translate(${from})`);n.tips[1].setAttribute('transform',`translate(${to})`);
}

// A line with softly rounded corners
function bend(ps){
  let d=`M${ps[0]}`;
  for(let i=1;i<ps.length-1;i++){
    const [a,b,c]=[ps[i-1],ps[i],ps[i+1]], la=Math.hypot(b[0]-a[0],b[1]-a[1]), lc=Math.hypot(c[0]-b[0],c[1]-b[1]), q=Math.min(7,la/2,lc/2);
    if(q<.5){d+=`L${b}`;continue}
    d+=`L${b[0]+(a[0]-b[0])*q/la} ${b[1]+(a[1]-b[1])*q/la}Q${b} ${b[0]+(c[0]-b[0])*q/lc} ${b[1]+(c[1]-b[1])*q/lc}`;
  }
  return d+`L${ps[ps.length-1]}`;
}

// ---- The card of actions beside whoever is picked
function showPop(){
  pop.hidden=!picked||!!linking||mode==='list';if(pop.hidden)return;
  const loose=!isTree()||phone.matches;pop.classList.toggle('docked',loose);
  if(loose){pop.style.left=pop.style.top='';return}
  const s=now.get(sel.id);if(!s)return;
  const w=pop.offsetWidth, h=pop.offsetHeight, W=stage.clientWidth, H=stage.clientHeight, x=s.x*camera.k+camera.x, y=s.y*camera.k+camera.y, half=s.h/2*camera.k, wide=s.w/2*camera.k;
  let left=x-w/2, top=y+half+14;
  if(top+h>H-10)top=y-half-14-h;
  if(top<10){top=y-h/2;left=x+wide+22+w<W?x+wide+22:x-wide-22-w}
  pop.style.left=Math.max(10,Math.min(W-w-10,left))+'px';pop.style.top=Math.max(10,Math.min(H-h-10,top))+'px';
}
function closePop(){if(!picked)return;picked=false;sel=root;mark();heat(null);showPop();history.replaceState(null,'',location.pathname+location.search)}
$('shutpop').onclick=closePop;
addEventListener('keydown',e=>{if(e.key==='Escape'&&!linking&&!document.querySelector('dialog[open]'))closePop()});

// ---- Changing a link: drag either end onto someone, or tap the end and then tap them
let linking=null;
// What picking a person would do, or null when it isn't possible
function plan(id,end,to){
  const child=byId.get(id), from=child?.parent;if(!from||!to)return null;
  if(end==='source')return to===from||within(to,child)?null:{moves:[[child,to]]};
  // The new child must not already be above this parent, or be one of their children
  if(to===child||to.parent===from||within(from,to))return null;
  // The two people trade places, unless the new child comes from below the old one
  return{moves:within(to,child)?[[to,from]]:[[to,from],[child,to.parent]]};
}
const under=(x,y)=>{const g=document.elementFromPoint(x,y)?.closest?.('#boxes .n');return g&&nodes.find(n=>n.e===g)};
function trace(x,y){
  const n=byId.get(linking.id);if(!n?.ends){letGo();return}
  const b=canvas.getBoundingClientRect(), keep=n.ends[linking.end==='source'?'target':'source'];
  $('ghost').setAttribute('d',`M${keep}L${(x-b.left-camera.x)/camera.k} ${(y-b.top-camera.y)/camera.k}`);
  const over=under(x,y);for(const m of nodes)m.e.classList.toggle('aim',m===over&&!!plan(linking.id,linking.end,m));
}
function grab(id,end,e){
  letGo();
  const n=byId.get(id), x0=e?.clientX??0, y0=e?.clientY??0, stop=new AbortController();
  linking={id,end,stop,held:!!e,at:e?0:performance.now()};
  hot=id;heat(id);canvas.classList.add('linking');for(const m of nodes)m.e.classList.toggle('no',!plan(id,end,m));
  $('linkmsg').textContent=t(end==='source'?'newparent':'newchild').replace('{a}',title(n)).replace('{b}',title(n.parent));$('linkbar').hidden=false;showPop();
  let far=false;const on=(k,f)=>addEventListener(k,f,{signal:stop.signal});
  on('pointermove',m=>{if(!e||Math.hypot(m.clientX-x0,m.clientY-y0)>6)far=true;if(far&&(linking.held||!fingers.size))trace(m.clientX,m.clientY)});
  on('pointerup',u=>{
    if(!linking?.held)return;linking.held=false;linking.at=performance.now();
    if(!far)return;                       // a tap: wait for a second tap on a person
    const to=under(u.clientX,u.clientY);if(to&&to.id!==id)connect(to);else letGo();
  });
  on('pointercancel',()=>{if(linking?.held)letGo()});
  on('keydown',k=>{if(k.key==='Escape')letGo()});
}
function letGo(){
  if(!linking)return;linking.stop.abort();linking=null;
  canvas.classList.remove('linking');$('linkbar').hidden=true;$('ghost').removeAttribute('d');showPop();
  for(const m of nodes)m.e.classList.remove('no','aim');
}
async function connect(to){
  const p=plan(linking.id,linking.end,to);
  if(!p){$('linkmsg').textContent=t('cantlink');return}
  letGo();
  const say=p.moves.map(([a,b])=>t('moveask').replace('{a}',title(a)).replace('{b}',title(b))).join('\n');
  if(!confirm(say))return;
  const steps=p.moves.map(([a,b])=>({op:'move',id:a.id,parent:b.id}));
  try{for(const c of steps)await send(c);const n=byId.get(steps[0].id);if(n)open(n)}catch{alert(t('failed'))}
}
// The tap that picks up a dot must not also count as choosing whatever is beneath it
canvas.addEventListener('click',e=>{if(linking&&performance.now()-linking.at<80)e.stopPropagation()},true);
canvas.addEventListener('click',e=>{if(dragged||e.target.closest('.n'))return;if(!linking)closePop();else if(!(performance.now()-linking.at<80))letGo()});
$('unlink').onclick=letGo;

const aim=()=>{cam.setAttribute('transform',`translate(${camera.x} ${camera.y}) scale(${camera.k})`);showPop()};
function zoom(f,x,y){
  cancelAnimationFrame(anim);if(spots.size){now=new Map([...spots].map(([k,s])=>[k,{...s}]));for(const n of nodes)drawBox(n)}
  const k=Math.max(.12,Math.min(5,camera.k*f));f=k/camera.k;
  camera={k,x:x-(x-camera.x)*f,y:y-(y-camera.y)*f};aim();
}
canvas.addEventListener('wheel',e=>{
  e.preventDefault();const b=canvas.getBoundingClientRect(), u=e.deltaMode?18:1;
  zoom(Math.exp(-Math.max(-60,Math.min(60,e.deltaY*u))*(e.ctrlKey?.012:.004)),e.clientX-b.left,e.clientY-b.top);
},{passive:false});
const fingers=new Map();let moved=0;
canvas.addEventListener('pointerdown',e=>{if(e.button)return;if(!fingers.size){moved=0;dragged=false}fingers.set(e.pointerId,[e.clientX,e.clientY])});
canvas.addEventListener('pointermove',e=>{
  const was=fingers.get(e.pointerId);if(!was)return;
  const pts=()=>[...fingers.values()], gap=()=>{const [a,b]=pts();return Math.hypot(a[0]-b[0],a[1]-b[1])}, mid=()=>{const p=pts();return[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length]};
  const g0=fingers.size>1?gap():0, m0=mid();fingers.set(e.pointerId,[e.clientX,e.clientY]);const m1=mid();
  moved+=Math.hypot(e.clientX-was[0],e.clientY-was[1]);
  if(moved<6)return;
  if(!dragged){dragged=true;canvas.setPointerCapture(e.pointerId)}
  const b=canvas.getBoundingClientRect();
  zoom(g0?gap()/g0:1,m1[0]-b.left,m1[1]-b.top);camera.x+=m1[0]-m0[0];camera.y+=m1[1]-m0[1];aim();
});
for(const x of ['pointerup','pointercancel'])addEventListener(x,e=>fingers.delete(e.pointerId));
$('zin').onclick=()=>zoom(1.35,stage.clientWidth/2,stage.clientHeight/2);
$('zout').onclick=()=>zoom(1/1.35,stage.clientWidth/2,stage.clientHeight/2);
$('fit').onclick=()=>{closePop();frame(nodes,true);aim()};

function tabs(){
  $('views').replaceChildren(...Object.entries(VIEWS).map(([v,d])=>{
    const b=el('button'), i=make('svg'), p=make('path');i.setAttribute('viewBox','0 0 24 24');i.setAttribute('aria-hidden','true');p.setAttribute('d',d);i.append(p);
    b.append(i,el('span',t('v_'+v)));b.dataset.v=v;b.setAttribute('aria-pressed',v===mode);b.onclick=()=>show(v);return b}));
  $('viewpick').replaceChildren(...Object.keys(VIEWS).map(v=>{const o=el('option',t('v_'+v));o.value=v;o.selected=v===mode;return o}));
  for(const e of document.querySelectorAll('[data-tip]')){e.title=t(e.dataset.tip);e.setAttribute('aria-label',e.title)}
  bar();look();
}
$('viewpick').onchange=e=>show(e.target.value);
function show(v,glide=true){
  letGo();picked=false;sel=root;focus=root;mark();const from=mode;mode=v;info();try{localStorage.setItem('view',v)}catch{}
  document.body.dataset.view=v;
  $('wheel').style.display=v==='wheel'?'':'none';$('list').hidden=v!=='list';
  canvas.style.display=v==='wheel'||v==='list'?'none':'';
  tabs();
  paint(glide&&from!=='wheel'&&from!=='list'&&v!=='wheel',true);
}
// Light, dark, or whatever the device uses
const LOOKS={auto:'M12 3a9 9 0 1 0 .01 0M12 3v18M12 7h6M12 12h9M12 17h6',light:'M12 8a4 4 0 1 0 .01 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5',dark:'M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z'};
let shade='auto';try{const s=localStorage.getItem('look');if(LOOKS[s])shade=s}catch{}
function look(){
  if(shade==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=shade;
  $('look').querySelector('path').setAttribute('d',LOOKS[shade]);$('look').title=t('look')+': '+t('l_'+shade);$('look').setAttribute('aria-label',$('look').title);
}
$('look').onclick=()=>{shade={auto:'light',light:'dark',dark:'auto'}[shade];try{localStorage.setItem('look',shade)}catch{}look();$('lookname').textContent=t('l_'+shade);$('lookname').hidden=false;clearTimeout(look.wait);look.wait=setTimeout(()=>$('lookname').hidden=true,1400)};
$('help').onclick=()=>$('helpbox').showModal();
$('shuthelp').onclick=()=>$('helpbox').close();

const button=(key,fn,cls='btn')=>{const b=el('button',t(key),cls);b.type='button';b.onclick=fn;return b};
function info(){
  const box=$('info'), n=sel;
  box.replaceChildren(el('h2',title(n)));
  for(const l of ['gu','hi','en'])if(l!==lang){const p=el('p',title(n,l),'en');p.lang=l;box.append(p)}
  if(n.parent){const p=el('p',t('under')+' ','from'), b=el('button',title(n.parent));b.onclick=()=>open(n.parent);p.append(b);box.append(p)}
  if(n.people.some(p=>p.unsure))box.append(el('p',t('unclear'),'note'));
  if(!ready)return;
  const d=el('div',null,'acts');d.append(button('edit',()=>edit(n),'btn main'),button('addchild',()=>edit(null,n)));
  if(n.people.length<6)d.append(button('partner',()=>{edit(n);$('partner').click()}));
  if(n.parent&&(isTree()||mode==='galaxy'))d.append(button('move',()=>grab(n.id,'source')));
  box.append(d);
}

const folded=new Map();
function list(){
  const row=n=>{const d=el('span',null,'row');d.append(el('span',title(n)));if(ready){const b=button('edit',e=>{e.preventDefault();edit(n)},'');b.setAttribute('aria-label',t('edit')+': '+title(n));d.append(b)}return d};
  const make=n=>{
    if(!n.kids.length){const d=el('div',null,'leaf');d.append(row(n));return d}
    const d=el('details'), s=el('summary');s.append(row(n));d.open=folded.get(n.id)??n.depth<2;d.ontoggle=()=>folded.set(n.id,d.open);d.append(s,...n.kids.map(make));return d};
  $('list').replaceChildren(make(root));
}
function hits(){
  const q=$('q').value.trim().toLowerCase(), box=$('hits');box.hidden=!q;if(!q)return;
  const found=nodes.filter(n=>n.people.some(p=>['gu','hi','en'].some(l=>p[l].toLowerCase().includes(q))));
  box.replaceChildren(...(found.length?found.map(n=>{
    const b=el('button',title(n));if(n.parent)b.append(el('small',t('in')+' '+title(n.parent)));
    b.onclick=()=>{$('q').value='';box.hidden=true;if(mode==='list')show('tree');open(n)};return b}):[el('p',t('none'))]));
}
function speak(l){
  lang=l;try{localStorage.setItem('lang',l)}catch{}
  document.documentElement.lang=l;document.title=t('title');
  for(const x of ['gu','hi','en'])$(x).setAttribute('aria-pressed',l===x);
  for(const e of document.querySelectorAll('[data-t]'))e.textContent=t(e.dataset.t);
  for(const e of document.querySelectorAll('[data-label]'))e.setAttribute('aria-label',t(e.dataset.label));
  $('q').placeholder=t('find');
  widths=new Map();mark();info();list();hits();status();tabs();paint(false,true);
}
for(const x of ['gu','hi','en'])$(x).onclick=()=>speak(x);

// Where edits are kept: the shared database, or this browser only when previewing on a computer
// A copy opened on a computer never touches the public database, so it is safe to try things there
const isLocal=u=>/^(file:|https?:\/\/(localhost|127\.0\.0\.1)([:/]|$))/.test(u);
const setDB=(window.FAMILY_DB||'').trim().replace(/\/+$/,''), local=isLocal(location.href);
const DB=local&&!isLocal(setDB)?'':setDB, preview=local&&!DB;
let ready=preview, trouble=false;
function status(){
  const key=trouble?'offline':preview?'preview':'';
  $('status').hidden=!key;$('status').textContent=key?t(key):'';
  $('history').hidden=$('canedit').hidden=!ready;
}
function refresh(){
  letGo();
  const s=sel?.id, f=focus?.id;build();
  sel=byId.get(s)||byId.get(f)||root;focus=sel.kids.length?sel:sel.parent||sel;
  mark();info();list();paint(true,true);bar();hits();status();if($('recent').open)showLog();
}
async function send(c){
  if(preview){changes['p'+String(Object.keys(changes).length).padStart(6,'0')]={...c,at:Date.now()};localStorage.setItem('changes',JSON.stringify(changes));refresh();return}
  const res=await fetch(DB+'/changes.json',{method:'POST',body:JSON.stringify({...c,at:{'.sv':'timestamp'}}),signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error(res.status);
  const {name}=await res.json();
  if(!changes[name]){changes[name]={...c,at:Math.max(Date.now(),...Object.values(changes).map(x=>x.at+1))};refresh()}
}
function listen(){
  const live=new EventSource(DB+'/changes.json');
  live.addEventListener('put',e=>{
    const {path,data}=JSON.parse(e.data), key=path.slice(1);
    if(!key)changes=data||{};
    else if(key.includes('/'))return;
    else if(data)changes[key]=data;else delete changes[key];
    ready=true;trouble=false;refresh();
  });
  live.onopen=()=>{trouble=false;status()};
  live.onerror=()=>{trouble=true;status()};
}

// The edit form
const LANGS=[['en','English'],['gu','ગુજરાતી'],['hi','हिन्दी']];
let target=null, parentOf=null;
function addRow(p={gu:'',hi:'',en:'',unsure:false}){
  const f=el('fieldset'), three=el('div',null,'three'), own=new Set(), inputs={}, picks={}, more={};
  // Spellings to tap, for anyone without a Gujarati or Hindi keyboard
  const choices=()=>{
    const en=inputs.en.value.trim(), all=en&&Names.script(en)==='en'?Names.options(en,known):{gu:[],hi:[]};
    for(const l of ['gu','hi']){
      const same=en===p.en, list=all[l].filter(s=>s!==p[l]);
      if(p[l]&&list.length)same?list.unshift(p[l]):list.push(p[l]);
      const box=picks[l];box.replaceChildren();if(!list.length)continue;
      box.append(el('small',t('pick')));
      for(const s of more[l]?list:list.slice(0,6)){
        const b=el('button',s);b.type='button';b.lang=l;b.setAttribute('aria-pressed',s===inputs[l].value);
        b.onclick=()=>{
          own.add(l);f.unsure.checked=false;inputs[l].value=s;
          const o=l==='gu'?'hi':'gu';if(!own.has(o))inputs[o].value=Names.suggest(s,known)[o];
          choices();[...picks[l].querySelectorAll('button')].find(x=>x.textContent===s)?.focus()};
        box.append(b);
      }
      if(!more[l]&&list.length>6){const b=el('button',t('more'),'plain');b.type='button';b.onclick=()=>{more[l]=true;choices();picks[l].querySelectorAll('button')[6]?.focus()};box.append(b)}
    }
  };
  for(const [l,label] of LANGS){
    const lab=el('label',label), i=el('input');i.maxLength=80;i.value=p[l];i.lang=l;i.name=l;i.autocomplete='off';
    i.oninput=()=>{own.add(l);f.unsure.checked=false;const s=Names.suggest(i.value,known);for(const k in s)if(k!==l&&!own.has(k))inputs[k].value=s[k];choices()};
    const cell=el('div');inputs[l]=i;lab.append(i);cell.append(lab);
    if(l!=='en'){picks[l]=el('div',null,'picks');cell.append(picks[l])}
    three.append(cell);
  }
  const under=el('div',null,'under'), check=el('label',null,'check'), c=el('input');c.type='checkbox';c.checked=p.unsure;check.append(c,el('span',t('unsure')));
  f.unsure=c;f.inputs=inputs;choices();
  under.append(check,button('take',()=>{f.remove();rowsChanged()}));
  f.append(three,under);$('rows').append(f);rowsChanged();return f;
}
function rowsChanged(){const all=[...$('rows').children];all.forEach(f=>f.querySelector('.btn').hidden=all.length<2);$('partner').hidden=all.length>=6}
function edit(n,parent=null){
  letGo();
  target=n;parentOf=parent;$('err').textContent='';$('save').disabled=false;
  $('etitle').textContent=n?t('edit'):t('addunder')+' '+title(parent);
  $('rows').replaceChildren();(n?n.people:[undefined]).forEach(p=>addRow(p));
  $('remove').hidden=$('under').hidden=!n?.parent;
  if(n?.parent)$('parent').replaceChildren(...nodes.filter(x=>!within(x,n)).map(x=>{const o=el('option','\u2003'.repeat(x.depth)+title(x));o.value=x.id;o.selected=x===n.parent;return o}));
  $('editor').showModal();$('rows').querySelector('input').focus();
}
function read(){
  return[...$('rows').children].map(f=>{
    const p={gu:'',hi:'',en:'',unsure:f.unsure.checked};
    // A name typed in the "wrong" box still goes to its own language
    for(const [l] of LANGS){const v=f.inputs[l].value.trim().replace(/\s+/g,' ');if(!v)continue;const real=Names.script(v);if(real===l)p[l]=v;else if(!f.inputs[real].value.trim())p[real]=v}
    return p});
}
async function saving(work,err,dialog){
  const bs=[...dialog.querySelectorAll('button')].filter(b=>!b.disabled);err.textContent='';bs.forEach(b=>b.disabled=true);
  try{await work();return true}catch{err.textContent=t('failed');return false}finally{bs.forEach(b=>b.disabled=false)}
}
$('form').onsubmit=async e=>{
  e.preventDefault();
  const people=read();
  if(people.some(p=>!p.unsure&&!p.gu&&!p.hi&&!p.en)){$('err').textContent=t('empty');return}
  let id=target?.id;
  const ok=await saving(async()=>{
    if(!target){id='n'+[...crypto.getRandomValues(new Uint8Array(8))].map(x=>x.toString(16).padStart(2,'0')).join('');await send({op:'add',id,parent:parentOf.id,people});return}
    const now=byId.get(id)||target;
    if(JSON.stringify(people)!==JSON.stringify(clean(now.people)))await send({op:'set',id,people});
    if(target.parent&&$('parent').value!==now.parent?.id)await send({op:'move',id,parent:$('parent').value});
  },$('err'),$('editor'));
  if(ok){$('editor').close();if(byId.has(id))open(byId.get(id))}
};
$('partner').onclick=()=>addRow().querySelector('input').focus();
$('cancel').onclick=()=>$('editor').close();
$('remove').onclick=async()=>{
  const count=nodes.filter(x=>x!==target&&within(x,byId.get(target.id))).length;
  if(!confirm(title(target)+'\n'+(count?t('sureall'):t('sure'))))return;
  const up=target.parent.id;
  if(await saving(()=>send({op:'del',id:target.id}),$('err'),$('editor'))){$('editor').close();open(byId.get(up)||root)}
};

// Recent changes
function story(c){
  if(!c.was)return names(c.now);
  const l=[lang,'gu','hi','en'].find(l=>names(c.was,l)!==names(c.now,l))||lang;
  return names(c.was,l)+' → '+names(c.now,l);
}
function showLog(){
  const when=new Intl.DateTimeFormat({gu:'gu-IN',hi:'hi-IN',en:'en-IN'}[lang],{dateStyle:'medium',timeStyle:'short'});
  $('log').replaceChildren(...(log.length?log.slice(-100).reverse().map(c=>{
    const li=el('li'), s=el('span',t('op_'+c.op)+': '+story(c)+(c.place?` (${t('in')} ${names(c.place)})`:''));
    s.append(el('small',when.format(c.at)));
    li.append(s,button('undo',()=>saving(()=>send(c.undo),$('rerr'),$('recent'))));return li}):[el('li',t('nochanges'))]));
}
$('history').onclick=()=>{$('rerr').textContent='';showLog();$('recent').showModal()};
$('close').onclick=()=>$('recent').close();

$('q').oninput=hits;
$('q').onkeydown=e=>{if(e.key==='Enter')$('hits').querySelector('button')?.click();if(e.key==='Escape')$('hits').hidden=true};
document.addEventListener('click',e=>{if(!e.target.closest('.find'))$('hits').hidden=true});
const route=()=>open(byId.get(location.hash.slice(1))||root,false);
addEventListener('popstate',route);
if(preview)try{changes=JSON.parse(localStorage.getItem('changes'))||{}}catch{}
build();sel=focus=root;
speak(lang);show(mode,false);open(byId.get(location.hash.slice(1))||root,false,false);
if(DB){
  // A shared link may point to someone added by a visitor, who only appears once the changes load
  const wanted=location.hash.slice(1);listen();
  if(wanted&&!byId.has(wanted)){const wait=setInterval(()=>{if(ready){clearInterval(wait);if(byId.has(wanted)&&location.hash.slice(1)===wanted)open(byId.get(wanted),false,false)}},100)}
}
document.fonts?.addEventListener('loadingdone',()=>{widths=new Map();paint(false,true)});
addEventListener('resize',()=>paint(false,true));
}
