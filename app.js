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
const width=s=>{if(!widths.has(s)){ctx.font='600 100px "Anek Gujarati","Anek Devanagari","Gujarati Sangam MN","Kohinoor Devanagari",sans-serif';widths.set(s,ctx.measureText(s).width/100)}return widths.get(s)};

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
      const along=Math.min(chord/w,band*.9/rows,40), out=Math.min(band/w,(b-a)*r0*.92/rows,40);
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
  for(let x=n;x;x=x.parent)if(x.kids.length)opened.add(x.id);
  mark();info();paint(glide,true);
  if(push)history.pushState(null,'',n===root?location.pathname+location.search:'#'+n.id);
}

function group(box,head,list){
  if(!list.length)return;
  box.append(el('h3',head));const d=el('div',null,'people');
  for(const n of list){const b=el('button',title(n));b.onclick=()=>open(n);d.append(b)}
  box.append(d);
}
// ---- The canvas: five views that share the same boxes, so they glide from one to the next
const VIEWS={
  tree:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  side:'M3 9h5v6H3zM16 3h5v6h-5zM16 15h5v6h-5zM8 12h4M16 6h-4v12h4',
  galaxy:'M12 10a2 2 0 1 0 .01 0M4 4l6 6M20 5l-6 5M5 20l5-6M20 19l-6-5M12 3v7',
  wheel:'M12 3a9 9 0 1 0 .01 0M12 9a3 3 0 1 0 .01 0M12 3v6M12 15v6M3 12h6M15 12h6',
  bubbles:'M12 2.5a9.5 9.5 0 1 0 .01 0M9 7a3.5 3.5 0 1 0 .01 0M15.500 12a3 3 0 1 0 .01 0',
  rows:'M3 4h18M3 10h5M11 10h5M19 10h2M3 16h3M9 16h3M15 16h3M3 21h18',
  list:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1'};
const THEMES=['peacock','porcelain','dusk','rose','graphite'];
const stage=$('stage'), canvas=$('canvas'), cam=$('cam'), linkLayer=$('links'), boxLayer=$('boxes'), tipLayer=$('tips'), extra=$('extra');
let mode='tree', opened=new Set(), camera={x:0,y:0,k:1}, now=new Map(), spots=new Map(), anim=0, dragged=false, whole=false;
try{const v=localStorage.getItem('view');if(VIEWS[v])mode=v}catch{}
const isTree=()=>mode==='tree'||mode==='side';
const make=(tag,cls)=>{const e=document.createElementNS(NS,tag);if(cls)e.setAttribute('class',cls);return e};

function boxes(){
  if(!opened.size)for(const n of nodes)if(n.depth<2)opened.add(n.id);
  linkLayer.replaceChildren();boxLayer.replaceChildren();tipLayer.replaceChildren();
  for(const n of nodes){
    n.l=make('path');n.l.style.setProperty('--c',`var(--b${branch(n)})`);linkLayer.append(n.l);
    const g=n.e=make('g');dress(g,n);
    n.r=make('rect','shape');n.x=make('text');n.m=make('text','more');g.append(n.r,n.x,n.m);n.said='';
    const go=()=>{
      if(linking){connect(n);return}
      if(isTree()&&n===sel&&n.kids.length){opened.has(n.id)?opened.delete(n.id):opened.add(n.id);paint(true,true)}
      else open(n)};
    g.addEventListener('click',()=>{if(!dragged)go()});
    g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}});
    g.addEventListener('focus',()=>{if(g.matches(':focus-visible'))frame([n],true)});
    boxLayer.append(g);
    n.tips=n.parent?['source','target'].map(end=>{
      const g=make('g','tip');g.style.setProperty('--c',`var(--b${branch(n)})`);
      const hit=make('circle','hit'), dot=make('circle');hit.setAttribute('r',13);dot.setAttribute('r',5.5);g.append(hit,dot);
      g.addEventListener('pointerdown',e=>{if(!e.button){e.stopPropagation();e.preventDefault();grab(n.id,end,e)}});
      g.addEventListener('click',e=>e.stopPropagation());
      tipLayer.append(g);return g}):[];
  }
}
const FS=17, LH=23;
const card=n=>{const ls=n.people.map(p=>nm(p));return{ls,w:Math.max(76,Math.max(...ls.map(width))*FS+(n.kids.length&&isTree()?52:32)),h:ls.length*LH+16}};
const shown=n=>opened.has(n.id)?n.kids:[];

const LAYOUT={
  // Cards from the top down. A group whose members are all closed hangs as a neat stack.
  tree(put){
    const block=n=>{
      const c=card(n), ks=shown(n);
      if(!ks.length)return{w:c.w,mid:c.w/2,place:(x,y)=>put(n,x+c.w/2,y+c.h/2,c)};
      const bs=ks.map(block);
      if(ks.every(k=>!shown(k).length)){
        const cs=ks.map(card), w=Math.max(c.w,46+Math.max(...cs.map(k=>k.w)));
        return{w,mid:c.w/2,place(x,y){put(n,x+c.w/2,y+c.h/2,c);let yy=y+c.h+14;ks.forEach((k,i)=>{put(k,x+46+cs[i].w/2,yy+cs[i].h/2,{...cs[i],hang:true});yy+=cs[i].h+12})}};
      }
      let at=0;const xs=bs.map(b=>{const x=at;at+=b.w+30;return x}), total=at-30;
      const mid=(xs[0]+bs[0].mid+xs[xs.length-1]+bs[bs.length-1].mid)/2, pad=Math.max(0,c.w/2-mid);
      return{w:Math.max(total+pad,pad+mid+c.w/2),mid:pad+mid,place(x,y){put(n,x+pad+mid,y+c.h/2,c);bs.forEach((b,i)=>b.place(x+pad+xs[i],y+c.h+64))}};
    };
    block(root).place(0,0);
  },
  side(put){
    const col=[];const walk=n=>{col[n.depth]=Math.max(col[n.depth]||0,card(n).w);shown(n).forEach(walk)};walk(root);
    const left=col.map((_,i)=>col.slice(0,i).reduce((s,w)=>s+w+70,0));let y=0;
    const go=n=>{const c=card(n), ks=shown(n);let my;
      if(ks.length){const ys=ks.map(go);my=(ys[0]+ys[ys.length-1])/2}else{my=y+c.h/2;y+=c.h+12}
      put(n,left[n.depth]+c.w/2,my,c);return my};
    go(root);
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
    const W=Math.max(700,Math.min(1500,space().w*1.25));let y=0;
    for(let d=0;d<=height(root);d++){
      const all=nodes.filter(n=>n.depth===d);say(0,y,t('gen')+' '+(d+1));y+=26;
      let x=0, tall=0;
      for(const n of all){const c=card(n);if(x&&x+c.w>W){x=0;y+=tall+12;tall=0}put(n,x+c.w/2,y+c.h/2,c);x+=c.w+12;tall=Math.max(tall,c.h)}
      y+=tall+44;
    }
  }
};
// The part of the stage that the side panel doesn't cover
function space(){
  const wide=matchMedia('(min-width:861px)').matches;
  return{w:wide?stage.clientWidth-370:stage.clientWidth,h:(canvas.clientHeight||stage.clientHeight)-(wide?56:52)};
}
function frame(list,gently){
  const ss=list.map(n=>spots.get(n.id)).filter(s=>s&&s.o);if(!ss.length)return;
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const s of ss){const px=s.w/2+(s.free?Math.abs(s.tx)*2:0), py=s.h/2+(s.free?Math.abs(s.ty)*2:0);x0=Math.min(x0,s.x-px);x1=Math.max(x1,s.x+px);y0=Math.min(y0,s.y-py);y1=Math.max(y1,s.y+py)}
  const a=space(), c=camera;
  if(gently&&c.k>=.6&&x0*c.k+c.x>=8&&x1*c.k+c.x<=a.w-8&&y0*c.k+c.y>=8&&y1*c.k+c.y<=a.h-8)return;
  const pad=mode==='rows'?36:26, fit=Math.min((a.w-pad*2)/(x1-x0),(a.h-pad*2)/(y1-y0)), low=!whole&&(isTree()||mode==='rows')?.62:.1;
  const k=Math.max(low,Math.min(fit,mode==='bubbles'?4:1.25));
  const s=spots.get(sel.id), over=k>fit;
  let cx=(x0+x1)/2, cy=(y0+y1)/2;
  // Too big to fit: keep the selected person in sight instead
  if(over&&s){if((x1-x0)*k>a.w-pad*2)cx=mode==='side'||mode==='rows'?x0+(a.w/2-pad)/k:s.x;if((y1-y0)*k>a.h-pad*2)cy=mode==='side'?s.y:Math.max(y0+(a.h/2-pad)/k,s.y)}
  camera={k,x:a.w/2-cx*k,y:a.h/2-cy*k};
}
function paint(glide=true,reframe=false){
  if(mode==='list')return;
  if(mode==='wheel'){move(glide);return}
  spots=new Map();const says=[];
  LAYOUT[mode]((n,x,y,c)=>{
    spots.set(n.id,{x,y,w:c.w,h:c.h,r:c.r??12,tx:c.tx||0,ty:c.ty||0,rot:c.rot||0,size:c.size||FS,o:1,free:!!c.free,hang:!!c.hang,bubble:!!c.bubble});
    const key=c.ls.join('|');
    if(n.said!==key){n.said=key;n.x.replaceChildren(...c.ls.map(s=>{const e=make('tspan');e.textContent=s;return e}))}
  },(x,y,s)=>says.push([x,y,s]));
  for(const n of nodes)if(!spots.has(n.id)){let up=n.parent;while(!spots.has(up.id)||!spots.get(up.id).o)up=up.parent;spots.set(n.id,{...spots.get(up.id),o:0})}
  extra.replaceChildren(...says.map(([x,y,s])=>{const e=make('text');e.setAttribute('x',x);e.setAttribute('y',y+10);e.textContent=s;return e}));
  for(const n of nodes){
    const s=spots.get(n.id);n.e.classList.toggle('free',s.free);n.e.classList.toggle('bubble',s.bubble);
    n.m.textContent=isTree()&&n.kids.length?(opened.has(n.id)?'−':'+'+n.kids.length):'';
    n.e.setAttribute('tabindex',s.o?'0':'-1');
    if(isTree()&&n.kids.length)n.e.setAttribute('aria-expanded',opened.has(n.id));else n.e.removeAttribute('aria-expanded');
  }
  const c0={...camera};
  if(reframe)sel===root||mode==='rows'&&sel===root?frame(nodes):frame(nodes.filter(n=>within(n,sel)||n===sel.parent&&mode!=='bubbles'),mode!=='bubbles');
  const c1={...camera}, was=new Map(nodes.map(n=>{const s=spots.get(n.id);return[n.id,now.get(n.id)||{...(now.get(n.parent?.id)||s),o:0}]}));
  const start=performance.now(), still_=still.matches||!glide;cancelAnimationFrame(anim);
  const step=at=>{
    const x=still_?1:Math.min(1,Math.max(0,at-start)/550), e=1-Math.pow(1-x,3), mix=(a,b)=>a+(b-a)*e;
    now=new Map();
    for(const n of nodes){
      const a=was.get(n.id), b=spots.get(n.id), s={...b};
      for(const k of ['x','y','w','h','r','tx','ty','size','o'])s[k]=mix(a[k],b[k]);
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
    const badge=n.m.textContent?10:0, lh=s.size*1.32;
    n.x.setAttribute('transform',`translate(${s.tx-badge} ${s.ty}) rotate(${s.rot})`);n.x.setAttribute('font-size',s.size);
    [...n.x.children].forEach((e,i,all)=>{e.setAttribute('x',0);e.setAttribute('y',(i-(all.length-1)/2)*lh+s.size*.06)});
    n.m.setAttribute('x',s.w/2-16);n.m.setAttribute('y',1);
  }
  const p=n.parent&&now.get(n.parent.id), none=hide||!p||mode==='bubbles'||mode==='rows';
  n.l.style.display=none?'none':'';
  const near=n===sel||n.parent===sel, tips=ready&&!none&&s.o>.95&&(isTree()||near);
  for(const g of n.tips)g.style.display=tips?'':'none';
  if(none)return;
  n.l.style.setProperty('--o',s.o);
  // Links leave the parent side by side, so that each end can be picked up on its own
  const fan=(room,gap)=>(n.i-(n.parent.kids.length-1)/2)*Math.min(gap,room*.8/n.parent.kids.length);
  let d, from, to;
  if(mode==='galaxy'){
    const cx=(p.x+s.x)/2+p.x*.12, cy=(p.y+s.y)/2+p.y*.12, on=u=>[(1-u)**2*p.x+2*u*(1-u)*cx+u*u*s.x,(1-u)**2*p.y+2*u*(1-u)*cy+u*u*s.y];
    d=`M${p.x} ${p.y}Q${cx} ${cy} ${s.x} ${s.y}`;from=on(n.depth<2?.46:.5);to=on(n.depth<2?.62:.82);
  }else if(mode==='side'){const a=p.x+p.w/2, y=p.y+fan(p.h,17), b=s.x-s.w/2, m=(a+b)/2;d=`M${a} ${y}C${m} ${y} ${m} ${s.y} ${b} ${s.y}`;from=[a,y];to=[b,s.y]}
  else if(s.hang){const a=p.x-p.w/2+14, b=s.x-s.w/2;d=`M${a} ${p.y+p.h/2}V${s.y-8}Q${a} ${s.y} ${a+8} ${s.y}H${b}`;from=[a+3,s.y-3];to=[b,s.y]}
  else{const x=p.x+fan(p.w,28), a=p.y+p.h/2, b=s.y-s.h/2, m=(a+b)/2;d=`M${x} ${a}C${x} ${m} ${s.x} ${m} ${s.x} ${b}`;from=[x,a];to=[s.x,b]}
  n.l.setAttribute('d',d);n.ends={source:from,target:to};
  n.tips[0].setAttribute('transform',`translate(${from})`);n.tips[1].setAttribute('transform',`translate(${to})`);
}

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
  const n=byId.get(id), x0=e.clientX, y0=e.clientY, stop=new AbortController();
  linking={id,end,stop,held:true};
  canvas.classList.add('linking');for(const m of nodes)m.e.classList.toggle('no',!plan(id,end,m));
  $('linkmsg').textContent=t(end==='source'?'newparent':'newchild').replace('{a}',title(n)).replace('{b}',title(n.parent));$('linkbar').hidden=false;
  let far=false;const on=(k,f)=>addEventListener(k,f,{signal:stop.signal});
  on('pointermove',m=>{if(Math.hypot(m.clientX-x0,m.clientY-y0)>6)far=true;if(far&&(linking.held||!fingers.size))trace(m.clientX,m.clientY)});
  on('pointerup',u=>{
    if(!linking?.held)return;linking.held=false;linking.at=performance.now();
    if(!far)return;                       // a tap: wait for a second tap on a person
    const to=under(u.clientX,u.clientY);if(to)connect(to);else letGo();
  });
  on('pointercancel',()=>{if(linking?.held)letGo()});
  on('keydown',k=>{if(k.key==='Escape')letGo()});
}
function letGo(){
  if(!linking)return;linking.stop.abort();linking=null;
  canvas.classList.remove('linking');$('linkbar').hidden=true;$('ghost').removeAttribute('d');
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
canvas.addEventListener('click',e=>{if(linking&&!(performance.now()-linking.at<80)&&!dragged&&!e.target.closest('.n'))letGo()});
$('unlink').onclick=letGo;

const aim=()=>cam.setAttribute('transform',`translate(${camera.x} ${camera.y}) scale(${camera.k})`);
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
$('zin').onclick=()=>zoom(1.35,space().w/2,space().h/2);
$('zout').onclick=()=>zoom(1/1.35,space().w/2,space().h/2);
$('fit').onclick=()=>{whole=true;open(root);whole=false};
$('all').onclick=()=>{
  const full=nodes.every(n=>!n.kids.length||opened.has(n.id));
  opened=new Set(nodes.filter(n=>n.kids.length&&(!full||n.depth<2)).map(n=>n.id));open(root);tabs();
};

function tabs(){
  $('views').replaceChildren(...Object.entries(VIEWS).map(([v,d])=>{
    const b=el('button'), i=make('svg'), p=make('path');i.setAttribute('viewBox','0 0 24 24');i.setAttribute('aria-hidden','true');p.setAttribute('d',d);i.append(p);
    b.append(i,el('span',t('v_'+v)));b.dataset.v=v;b.setAttribute('aria-pressed',v===mode);b.onclick=()=>show(v);return b}));
  for(const b of $('themes').children){b.title=t('c_'+b.dataset.c);b.setAttribute('aria-label',t('theme')+': '+b.title)}
  for(const [id,key] of [['zin','zin'],['zout','zout'],['fit','fit']]){$(id).title=t(key);$(id).setAttribute('aria-label',t(key))}
  $('all').textContent=nodes.every(n=>!n.kids.length||opened.has(n.id))?t('shut'):t('openall');
}
function show(v,glide=true){
  letGo();
  const from=mode;mode=v;try{localStorage.setItem('view',v)}catch{}
  document.body.dataset.view=v;
  $('wheel').style.display=v==='wheel'?'':'none';$('list').hidden=v!=='list';
  canvas.style.display=v==='wheel'||v==='list'?'none':'';
  tabs();$('views').querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
  paint(glide&&from!=='wheel'&&from!=='list'&&v!=='wheel',true);
}
function theme(c){
  document.documentElement.dataset.theme=c;try{localStorage.setItem('theme',c)}catch{}
  for(const b of $('themes').children)b.setAttribute('aria-pressed',b.dataset.c===c);
}
$('themes').append(...THEMES.map(c=>{const b=el('button');b.dataset.c=c;b.dataset.theme=c;b.onclick=()=>theme(c);return b}));
{let c;try{c=localStorage.getItem('theme')}catch{}theme(THEMES.includes(c)?c:THEMES.includes(window.FAMILY_THEME)?window.FAMILY_THEME:'peacock')}

const button=(key,fn,cls='btn')=>{const b=el('button',t(key),cls);b.type='button';b.onclick=fn;return b};
function info(){
  const box=$('info'), n=sel;$('about').hidden=n!==root;
  box.replaceChildren(el('h2',title(n)));
  for(const l of ['gu','hi','en'])if(l!==lang){const p=el('p',title(n,l),'en');p.lang=l;box.append(p)}
  if(ready){const d=el('div',null,'acts');d.append(button('edit',()=>edit(n),'btn main'),button('addchild',()=>edit(null,n)));box.append(d)}
  if(n.parent)group(box,t('prev'),[n.parent]);
  group(box,t('next'),n.kids);
  if(n.parent)group(box,t('same'),n.parent.kids.filter(k=>k!==n));
  if(n.people.some(p=>p.unsure))box.append(el('p',t('unclear'),'note'));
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
  mark();info();list();paint(true);hits();status();if($('recent').open)showLog();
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
