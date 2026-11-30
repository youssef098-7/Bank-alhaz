// منطق لعبة بنك الحظ: بيشتغل في السيرفر وفي المتصفح (للعب المحلي ضد الروبوتات)
const S=[['البداية','g'],['الهرم','p',60,0],['حظ','c'],['فيصل','p',60,0],['ضريبة دخل','t',100],['محطة رمسيس','s',200],['المعادي','p',100,0],['السجن','j'],['الزمالك','p',140,1],['مصر الجديدة','p',140,1],['شركة الكهرباء','u',150],['المهندسين','p',180,2],['حظ','c'],['الدقي','p',180,2],['استراحة','f'],['مدينة نصر','p',220,3],['محطة الإسكندرية','s',200],['التجمع','p',220,3],['الشيخ زايد','p',260,4],['شركة المياه','u',150],['الرحاب','p',260,4],['اذهب للسجن','x'],['سيدي بشر','p',300,5],['حظ','c'],['الساحل','p',300,5],['محطة الأقصر','s',200],['ضريبة رفاهية','t',100],['العاصمة','p',400,5]];
const K=[['استلم مكافأة 100',p=>p.m+=100,1],['ادفع غرامة سرعة 80',p=>p.m-=80,0],['ارجع للبداية واستلم 200',p=>{p.p=0;p.m+=200},1],['اذهب للسجن',p=>{p.p=7;p.j=1},0],['اتقدّم 3 خانات',0,1],['استلم 150 من البنك',p=>p.m+=150,1]];
const clone=o=>JSON.parse(JSON.stringify(o)),log=(x,t)=>{x.log.push(t);x.log=x.log.slice(-30)};
const owned=(x,o,f)=>S.reduce((n,s,i)=>n+(f(s)&&x.own[i]===o?1:0),0);
function rent(x,sq,o){const s=S[sq];
 if(s[1]=='s')return 50*owned(x,o,t=>t[1]=='s');
 if(s[1]=='u')return(x.d[0]+x.d[1])*10*owned(x,o,t=>t[1]=='u');
 const all=S.every((t,i)=>t[3]!==s[3]||x.own[i]===o);return s[2]/10*(all?2:1)}
function land(x,P){const s=S[P.p],t=s[1];
 if('psu'.includes(t)){const o=x.own[P.p];
  if(o===undefined)x.pend=P.p;
  else if(x.pl[o].id!=P.id){const r=rent(x,P.p,o);P.m-=r;x.pl[o].m+=r;log(x,P.n+' دفع '+r+' إيجار لـ '+x.pl[o].n)}}
 else if(t=='t'){P.m-=s[2];log(x,P.n+' دفع '+s[2]+' ضريبة')}
 else if(t=='c'){const k=K[Math.random()*K.length|0];log(x,P.n+' سحب كارت: '+k[0]);x.cd={t:k[0],g:k[2],w:P.n};x.cn=(x.cn||0)+1;if(k[1])k[1](P);else{P.p=(P.p+3)%28;land(x,P)}}
 else if(t=='x'){P.p=7;P.j=1;log(x,P.n+' راح السجن')}}
const acts={
 roll:x=>{const P=x.pl[x.t],a=1+Math.random()*6|0,b=1+Math.random()*6|0;x.d=[a,b];x.r=1;x.k=(x.k||0)+1;
  if(P.j){P.j=0;log(x,P.n+' خرج من السجن وده دوره اللي راح');return}
  const old=P.p;P.p=(P.p+a+b)%28;if(P.p<old){P.m+=200;log(x,P.n+' عدّى على البداية +200')}
  log(x,P.n+' رمى '+(a+b)+' ووصل '+S[P.p][0]);land(x,P)},
 buy:x=>{const P=x.pl[x.t],s=S[x.pend];if(P.m<s[2])return;P.m-=s[2];x.own[x.pend]=x.t;log(x,P.n+' اشترى '+s[0]);x.pend=null},
 end:x=>{const P=x.pl[x.t];
  if(P.m<0){P.o=1;for(const k in x.own)if(x.own[k]===x.t)delete x.own[k];log(x,P.n+' أفلس')}
  const al=x.pl.filter(p=>!p.o);if(al.length<2){x.ph='over';x.w=al[0]?al[0].n:'';return}
  do x.t=(x.t+1)%x.pl.length;while(x.pl[x.t].o);x.r=0;x.pend=null},
 start:x=>{x.ph='play'},
 bot:x=>{if(x.pl.length>=6)return;const n=x.pl.filter(p=>p.b).length+1;x.pl.push({id:'b'+n,n:'روبوت '+n,b:1,c:x.pl.length,p:0,m:1500,j:0,o:0})}
};
if(typeof module!=="undefined")module.exports={S,K,clone,log,owned,rent,land,acts};
