// Brand Studio configuration: kept separately from orders and existing menu storage.
const c = (id, label, title, desc, theme, menuId, rule, priority, image) => ({id,label,title,desc,theme,menuId,rule,priority,image,cta:'추천 메뉴 주문하기',enabled:true,start:'',end:''});
export const DEFAULT_BRAND = { campaigns: [
 c('christmas','CHRISTMAS SPECIAL','크리스마스\n스페셜 에디션','한 해의 끝, 따뜻한 커피로 마음을 전하세요.','christmas',5,'christmas',100,'/brand/christmas.webp'),
 c('newyear','NEW YEAR','새해, 새로운 시작','한 잔의 여유로 시작하는 새로운 하루.','newyear',2,'newyear',90,'/brand/latte-hot.webp'),
 {...c('seollal','LUNAR NEW YEAR','온기를 나누는 설날','소중한 사람과 함께하는 따뜻한 시간.','seollal',36,'dates',80,'/brand/tea.webp'),enabled:false},
 {...c('chuseok','CHUSEOK','달빛처럼 따스하게','풍성한 마음을 담은 고소한 한 잔.','chuseok',13,'dates',80,'/brand/latte-hot.webp'),enabled:false},
 c('spring','SPRING COLLECTION','봄, 설렘을 담다','싱그러운 봄을 닮은 달콤한 한 잔.','spring',29,'spring',10,'/brand/strawberry.webp'),
 c('summer','SUMMER COLLECTION','시원한 여름의 순간','상큼한 레몬으로 기분 좋은 리프레시.','summer',34,'summer',10,'/brand/lemon.webp'),
 c('autumn','AUTUMN COLLECTION','가을의 깊은 여운','고소하고 달콤한 커피와 함께하는 여유.','autumn',10,'autumn',10,'/brand/latte-hot.webp'),
 c('winter','WINTER COLLECTION','따스한 겨울 한 잔','부드러운 초콜릿 향으로 채우는 오늘.','winter',5,'winter',10,'/brand/mocha.webp'),
],photos:{}};
const themes=['christmas','newyear','seollal','chuseok','spring','summer','autumn','winter'];
const rules=[...themes.filter(x=>!['seollal','chuseok'].includes(x)),'dates','always'];
const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const assetOK=s=>typeof s==='string'&&( /^\/brand\/(?:americano-ice|americano-hot|latte-ice|latte-hot|mocha|matcha|frappe|strawberry|lemon|tea|toast|waffle|christmas)\.webp$/.test(s)||/^\/api\/brand-image\/[a-f0-9-]{36}$/.test(s));
const txt=(s,n)=>String(s??'').trim().slice(0,n);
export function cleanBrand(b,menu){
 if(!b||!Array.isArray(b.campaigns)||b.campaigns.length>40)throw Error('프로모션은 최대 40개까지 등록할 수 있어요.');
 const seen=new Set(), ids=new Set(menu.map(m=>m.id));
 const campaigns=b.campaigns.map(x=>{
  const id=txt(x.id,64), title=txt(x.title,80), rule=txt(x.rule,20), theme=txt(x.theme,20), menuId=Number(x.menuId)||0;
  if(!/^[a-zA-Z0-9_-]+$/.test(id)||seen.has(id)||!title||!rules.includes(rule)||!themes.includes(theme))throw Error('캠페인 이름·테마·노출 규칙을 확인해 주세요.'); seen.add(id);
  if(x.enabled&&rule==='dates'&&(!dateOK(x.start)||!dateOK(x.end)||x.start>x.end))throw Error('노출 시작일과 종료일을 확인해 주세요.');
  
  return {id,title,label:txt(x.label,40),desc:txt(x.desc,180),cta:txt(x.cta,30)||'메뉴 보기',theme,rule,menuId:ids.has(menuId)?menuId:0,enabled:!!x.enabled,priority:Math.max(0,Math.min(999,Math.round(Number(x.priority)||0))),start:dateOK(x.start)?x.start:'',end:dateOK(x.end)?x.end:'',image:assetOK(x.image)?x.image:''};
 });
 const photos={}; for(const [k,v] of Object.entries(b.photos||{}).slice(0,900)){if(/^\d+-(hot|ice|default)$/.test(k)&&assetOK(v))photos[k]=v;}
 return {campaigns,photos};
}
