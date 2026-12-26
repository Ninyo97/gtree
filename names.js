// Converts names between Gujarati, Hindi and English spelling.
{
const GU=/[\u0A80-\u0AFF]/, HI=/[\u0900-\u097F]/;
const guToHi=s=>s.replace(/ળ/g,'લ').replace(/[\u0A81-\u0AEF]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x180));
const hiToGu=s=>s.normalize('NFD').replace(/[\u0901-\u0963\u0966-\u096F]/g,c=>String.fromCharCode(c.charCodeAt(0)+0x180));
const CONS={ક:'k',ખ:'kh',ગ:'g',ઘ:'gh',ઙ:'n',ચ:'ch',છ:'chh',જ:'j',ઝ:'z',ઞ:'n',ટ:'t',ઠ:'th',ડ:'d',ઢ:'dh',ણ:'n',ત:'t',થ:'th',દ:'d',ધ:'dh',ન:'n',પ:'p',ફ:'f',બ:'b',ભ:'bh',મ:'m',ય:'y',ર:'r',લ:'l',ળ:'l',વ:'v',શ:'sh',ષ:'sh',સ:'s',હ:'h'};
const VOW={અ:'a',આ:'a',ઇ:'i',ઈ:'i',ઉ:'u',ઊ:'u',ઋ:'ru',ઍ:'e',એ:'e',ઐ:'ai',ઑ:'o',ઓ:'o',ઔ:'au'};
const SIGN={'ા':'a','િ':'i','ી':'i','ુ':'u','ૂ':'u','ૃ':'ru','ૅ':'e','ે':'e','ૈ':'ai','ૉ':'o','ો':'o','ૌ':'au'};
// Gujarati word to everyday English spelling, e.g. રતનલાલ -> Ratanlal
function roman(word){
  const u=[], cs=[...word];
  for(let i=0;i<cs.length;i++){
    const c=cs[i], last=u[u.length-1];
    if(c==='જ'&&cs[i+1]==='્'&&cs[i+2]==='ઞ'){u.push({c:'gn',v:'a',soft:true});i+=2}
    else if(CONS[c])u.push({c:CONS[c],v:'a',soft:true,joined:!!last?.halant});
    else if(VOW[c])u.push({c:'',v:VOW[c]});
    else if(SIGN[c]&&last){last.v=SIGN[c];last.soft=false}
    else if(c==='્'&&last){last.v='';last.soft=false;last.halant=true}
    else if((c==='ં'||c==='ઁ')&&last)last.nasal=true;
    else if(/[^\u0A80-\u0AFF]/.test(c))u.push({c,v:''});
  }
  for(let i=u.length-1;i>0;i--){
    const x=u[i];if(!x.soft||x.joined||x.nasal)continue;
    if(i===u.length-1||(u[i-1].v&&u[i+1].v&&!u[i+1].halant))x.v='';
  }
  const s=u.map((x,i)=>x.c+x.v+(x.nasal?(/^[pbmf]/.test(u[i+1]?.c||'')?'m':'n'):'')).join('');
  return s.charAt(0).toUpperCase()+s.slice(1);
}
const toEn=s=>s.split(' ').map(roman).join(' ');
// ---- English to Gujarati. English spelling is ambiguous (t is ત or ટ, a is અ or આ), so this gives several likely spellings, best first.
const COMMON=`અજય અતુલ અનિલ અનિતા અનુરાગ અપૂર્વ અભિષેક અમર અમિત અમૃત અમૃતા અરવિંદ અરુણ અરુણા અર્જુન અર્ચના અલ્પા અલ્પેશ અવની અશોક અંકિત અંકિતા અંજના અંજલિ આકાશ આદિત્ય આનંદ આરતી આર્યન આશા આશિષ ઇલા ઈશ્વર ઈશા ઉદય ઉમા ઉર્મિલા ઉર્વશી ઉષા ઋત્વિક ઋષિ એકતા ઓમ કનુ કપિલ કમલ કમલેશ કરણ કરિશ્મા કલ્પેશ કવિતા કાજલ કાંતિ કાંતિલાલ કાર્તિક કાવ્યા કિંજલ કીર્તિ કુણાલ કુમાર કુસુમ કૃણાલ કૃતિ કૃપા કૃષ્ણ કૃષ્ણા કેતન કેતકી કેયૂર કેવલ કૈલાસ કોકિલા કૌશિક કૌશલ ક્રિશ ખુશી ખુશ્બુ ગણેશ ગાયત્રી ગિરીશ ગોપાલ ગોવિંદ ગૌતમ ગૌરવ ગૌરી ચંદ્ર ચંદ્રેશ ચંદ્રિકા ચાર્મી ચિરાગ ચિંતન ચેતના છગન છાયા જગદીશ જનક જય જયદીપ જયા જશોદા જસ્મીન જાગૃતિ જાનકી જાહ્નવી જિતેન્દ્ર જિતેશ જિનલ જીનલ જીવન જ્યોતિ ઝરણા ટીના ડિમ્પલ તન્વી તરુણ તારા તેજલ તેજસ તૃપ્તિ ત્રિશા દર્શન દર્શના દાસ દિલીપ દિવ્યા દિવ્યેશ દિશા દીપ દીપક દીપા દીપ્તિ દેવ દેવાંગ દેવી ધનંજય ધર્મ ધવલ ધારા ધીરજ ધીરુ ધ્રુવ ધ્રુવી નટવર નમ્રતા નરેન્દ્ર નરેશ નવીન નંદિની નિકિતા નિકુંજ નિખિલ નિતિન નિધિ નિરવ નિરાલી નિશા નીતા નીરજ નીલમ નેહા નેહલ પરેશ પલ્લવી પંકજ પાયલ પારુલ પાર્થ પાર્વતી પિયુષ પીયૂષ પુષ્પા પૂજા પૂનમ પ્રકાશ પ્રણવ પ્રતીક પ્રમોદ પ્રવીણ પ્રિયા પ્રિયંકા પ્રેમ ફાલ્ગુની બકુલ બળવંત બાલ બિંદુ બિપિન બીના ભગવાન ભરત ભાવના ભાવિક ભાવિન ભાવિની ભૂપેન્દ્ર ભૂમિ ભૂમિકા મગન મણિ મધુ મનન મનસુખ મનિષ મનીષ મયંક મયુર મહાવીર મહેન્દ્ર મહેશ મંગળા મંજુ માધવી માનસી માયા માલતી મિત મિતેશ મિત્તલ મિલન મિલિંદ મિહિર મીત મીનલ મુકુંદ મોના મોનિકા મોહન મોહિત મૌલિક યશ યશોદા યોગેશ રક્ષા રજની રણજીત રમણ રમીલા રવિ રશ્મિ રંજન રાકેશ રાખી રાજ રાજન રાજેન્દ્ર રાજેશ રાજીવ રાધા રાધિકા રામ રાહુલ રિદ્ધિ રિયા રીના રીટા રેખા રેણુકા રોનક રોશની લક્ષ્મી લલિત લલિતા લીલા લીના વર્ષા વસંત વંદના વિકાસ વિક્રમ વિજય વિનય વિનોદ વિપુલ વિમલ વિમલા વિરલ વિરાજ વિવેક વિશાલ વિષ્ણુ વીણા વીરેન વૈભવ વૈશાલી શંકર શાહ શારદા શાંતિ શિવ શિવમ શીતલ શીલા શુભમ શૈલેશ શોભા શ્યામ શ્રેયા શ્રુતિ સચિન સતીશ સરલા સરિતા સરોજ સવિતા સંગીતા સંજય સંદીપ સાગર સાવિત્રી સાહિલ સીતા સીમા સુધા સુધીર સુનીલ સુરેન્દ્ર સુરેશ સુશીલા સૂરજ સોનલ સોનિયા સૌરભ સ્મિતા સ્નેહા સ્વાતિ હર્ષ હર્ષદ હર્ષા હરિ હરીશ હરેશ હસમુખ હંસા હાર્દિક હિના હિમાંશુ હિરેન હિતેશ હીરા હીરાલાલ હેમંત હેમા હેમલતા પટેલ ગાંધી મહેતા દેસાઈ જોશી પારેખ ઇન્દુ ઈન્દુ મનીષા જ્યોત્સના શિરીષ મીનાક્ષી તુષાર નિર્મળા ભારતી કાંતા પૂર્ણિમા વિરાટ કૃપાલી રમણીક નિમેષ જલ્પા સમીર પરાગ વત્સલ સુરભિ ધ્વનિ રુચિ ગોરધન જીતુ માનવ કબીર ત્રિવેદી વ્યાસ ભટ્ટ ઠક્કર શેઠ`.split(' ');
const ENDS={bhai:'ભાઈ',ben:'બેન',behen:'બહેન',kumar:'કુમાર',lal:'લાલ',das:'દાસ',chandra:'ચંદ્ર'};
// Spellings people use for the same sound count as equal: Geeta = Gita, Pooja = Puja, Ashwin = Ashvin
const sound=s=>s.toLowerCase().replace(/ee|ii/g,'i').replace(/oo|uu/g,'u').replace(/aa/g,'a').replace(/w/g,'v').replace(/ph/g,'f').replace(/z|jh/g,'j').replace(/x/g,'ksh').replace(/ou/g,'au').replace(/([a-z])\1/g,'$1').replace(/iy(?=[aeou])/g,'i');
const loose=s=>s[0]+'|'+s.slice(1).replace(/a(?=.)/g,'');
const firstVowel=s=>(s.match(/[aeiou]/)||[''])[0];
let exact,near;
function index(){
  exact=new Map();near=new Map();
  for(const g of COMMON){const k=sound(roman(g));for(const [m,x] of [[exact,k],[near,loose(k)]])m.set(x,[...(m.get(x)||[]),g])}
}
const H='્', N='ં';
const LETTERS={chh:[['છ',0]],ch:[['ચ',0],['છ',.7]],ksh:[['ક્ષ',0]],kh:[['ખ',0]],gh:[['ઘ',0]],jh:[['ઝ',0]],th:[['થ',0],['ઠ',.55]],dh:[['ધ',0],['ઢ',.7]],ph:[['ફ',0]],bh:[['ભ',0]],sh:[['શ',0],['ષ',.5]],gn:[['જ્ઞ',0],['ગ્ન',.4]],gy:[['જ્ઞ',0],['ગ્ય',.4]],k:[['ક',0]],c:[['ક',0]],q:[['ક',0]],g:[['ગ',0]],j:[['જ',0]],z:[['ઝ',0],['જ',.3]],t:[['ત',0],['ટ',.5]],d:[['દ',0],['ડ',.55]],n:[['ન',0],['ણ',.62]],p:[['પ',0]],f:[['ફ',0]],b:[['બ',0]],m:[['મ',0]],y:[['ય',0]],r:[['ર',0]],l:[['લ',0],['ળ',.7]],v:[['વ',0]],w:[['વ',0]],s:[['સ',0],['શ',.8]],h:[['હ',0]],x:[['ક્ષ',0]]};
const MARK={a:'ા',i:'િ',I:'ી',u:'ુ',U:'ૂ',e:'ે',o:'ો',E:'ૈ',O:'ૌ'}, ALONE={a:'આ',i:'ઇ',I:'ઈ',u:'ઉ',U:'ઊ',e:'એ',o:'ઓ',E:'ઐ',O:'ઔ'};
function vowel(v,at){
  const {first,last,alone,cluster,next}=at;   // where the vowel sits in the word
  if(v==='aa')return[['a',0]];
  if(v==='a'){
    if(last)return cluster==='ndr'?[['',0],['a',.4]]:[['a',0],['',.8]];
    if(alone)return[['a',0],['',.2]];
    return next>1?[['',0],['a',.32]]:[['',0],['a',.3]];
  }
  if(v==='ee')return[['I',0],['i',.5]];
  if(v==='oo')return[['U',0],['u',.4]];
  if(v==='i')return last?[['I',0],['i',.4]]:at.end&&/^([nptdkrm]|sh)/.test(at.after)?[['I',0],['i',.08]]:[['i',0],['I',.35]];
  if(v==='u')return[['u',0],['U',.4]];
  if(v==='ai')return last?[['aI',0],['E',.6]]:[['E',0],['ai',.6]];
  if(v==='au'||v==='ou')return[['O',0],['au',.7]];
  return[[v,0]];
}
function join(a,b,start,vowelBefore){  // two consonants in a row: conjunct, separate letters or a nasal dot
  if(start)return[[H,0]];
  if(a==='n'&&!/^[nmyvwrlh]/.test(b))return vowelBefore==='e'?[[H,0],[N,.1],['',.7]]:[[N,0],[H,.35],['',.4]];
  if(a==='m'&&/^[pb]/.test(b))return[[N,0],[H,.35],['',.7]];
  if(a==='s'&&b==='r'||a==='n'&&/^[vw]/.test(b))return[['',0],[H,.3]];
  if(a===b||a==='r'||/^[yr]/.test(b))return[[H,0],['',.45]];
  if(/^(s|sh)$/.test(a)&&/^[tnvwmkp]/.test(b)||/^(k|p)$/.test(a)&&b==='t'||/^(ksh|x)$/.test(a))return[[H,0],['',.4]];
  if(b==='v'||b==='w')return[[H,0],['',.3]];
  return[['',0],[H,.4]];
}
function guess(word){
  const ts=word.match(/chh|ksh|ch|kh|gh|jh|th|dh|ph|bh|sh|gn(?=[aeiou])|gy|aa|ee|oo|ai(?![aeiou])|au|ou|[a-z]/g)||[];
  const isV=x=>/^[aeiou]/.test(x), vs=ts.filter(isV).length;
  let beam=[['',0,'']];  // text, cost, pending dot or join
  ts.forEach((x,i)=>{
    const p=ts[i-1], out=[];
    if(!isV(x)){
      const links=p&&!isV(p)?join(p,x,i===1,ts[i-2]):[['',0]];
      for(const [s,c] of beam)for(const [g,gc] of LETTERS[x])for(const [l,lc] of links){
        // the dot replaces the n or m it stands for
        const base=l===N?s.slice(0,-1):s;if(l===N&&/ણ$/.test(s))continue;
        out.push([base+l+g,c+gc+lc]);
      }
    }else{
      let next=0;while(ts[i+1+next]&&!isV(ts[i+1+next]))next++;
      let k=i-1, cluster='';while(k>=0&&!isV(ts[k]))cluster=ts[k--]+cluster;
      const at={first:vs>0&&!ts.slice(0,i).some(isV),last:i===ts.length-1,alone:vs===1,cluster,next,after:ts[i+1]||'',end:!ts.slice(i+1).some(isV)};
      const opts=!p&&x==='a'?[['-',0],['a',next>1?.5:.35]]:vowel(x,at);
      for(const [s,c] of beam)for(const [v,vc] of opts){
        let t=s;
        if(v==='-')t+='અ';
        else if(p&&!isV(p)){t+=v?MARK[v[0]]:'';for(const r of v.slice(1))t+=ALONE[r]}
        else if(p&&/^(i|ee)$/.test(p))t+='ય'+(v?MARK[v[0]]:'')+[...v.slice(1)].map(r=>ALONE[r]).join('');
        else t+=v?[...v].map(r=>ALONE[r]).join(''):'અ';
        out.push([t,c+vc]);
      }
    }
    beam=out.sort((a,b)=>a[1]-b[1]).slice(0,60);
  });
  // Krupa and Rutu are written with ઋ
  for(const [s,c] of [...beam])for(const [x,y] of [[/ક્ર[િુ]/,'કૃ'],[/^ર[િુ]/,'ઋ']])if(x.test(s))beam.push([s.replace(x,y),c+.2]);
  return beam;
}
function spellings(raw,known){
  if(!exact)index();
  const w=raw.normalize('NFD').toLowerCase().replace(/[^a-z]/g,'');if(!w)return[];
  const found=new Map(), add=(g,c)=>{if(g&&(!found.has(g)||found.get(g)>c))found.set(g,c)};
  const have=x=>known?.get(x)||known?.get(sound(x));
  if(have(w))add(have(w),-3);
  const look=(x,tail='',off=0)=>{
    const k=sound(x);
    for(const g of exact.get(k)||[])add(g+tail,off-2);
    for(const g of near.get(loose(k))||[])if(firstVowel(sound(roman(g)))===firstVowel(k)&&/a$/.test(sound(roman(g)))===/a$/.test(k))add(g+tail,off-1);
    for(const [g,c] of guess(x))add(g+tail,off+c);
  };
  look(w);
  for(const e in ENDS)if(w.endsWith(e)&&w.length>e.length+1){const x=w.slice(0,-e.length);if(have(x))add(have(x)+ENDS[e],-2.5);look(x,ENDS[e],-.5)}
  return[...found].sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
}
window.Names={
  guToHi,sound,
  script:s=>GU.test(s)?'gu':HI.test(s)?'hi':'en',
  // Likely Gujarati and Hindi spellings of a name typed in English, best first
  options(text,known,max=10){
    const words=text.trim().split(/\s+/).map(w=>spellings(w,known)).filter(x=>x.length);if(!words.length)return{gu:[],hi:[]};
    const top=words.map(x=>x[0]), all=[top.join(' ')];
    for(let r=1;r<20;r++)words.forEach((x,i)=>{if(x[r])all.push(top.map((t,j)=>j===i?x[r]:t).join(' '))});
    const pick=l=>[...new Set(l)].slice(0,max);
    return{gu:pick(all),hi:pick(all.map(guToHi))};
  },
  // Fill the other languages from whichever one was typed
  suggest(text,known){
    const s=text.trim();if(!s)return{};
    const from=this.script(s);
    if(from==='gu')return{hi:guToHi(s),en:toEn(s)};
    if(from==='hi'){const gu=hiToGu(s);return{gu,en:toEn(gu)}}
    const o=this.options(s,known);return o.gu.length?{gu:o.gu[0],hi:o.hi[0]}:{};
  }
};
}
