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
window.Names={
  guToHi,
  script:s=>GU.test(s)?'gu':HI.test(s)?'hi':'en',
  // Suggest the other spellings. English to Gujarati only works for names already in the tree (known).
  suggest(text,known){
    const s=text.trim();if(!s)return{};
    const from=this.script(s);
    if(from==='gu')return{hi:guToHi(s),en:toEn(s)};
    if(from==='hi'){const gu=hiToGu(s);return{gu,en:toEn(gu)}}
    const words=s.toLowerCase().split(/\s+/).map(w=>known.get(w));
    if(words.some(w=>!w))return{};
    const gu=words.join(' ');return{gu,hi:guToHi(gu)};
  }
};
}
