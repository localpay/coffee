// Shared customer / Brand Studio visual rules. No external image CDN.
const brandDay = () => new Date(Date.now()+9*3600e3).toISOString().slice(0,10);
const themeNames={christmas:'크리스마스',newyear:'신년',seollal:'설날',chuseok:'추석',spring:'봄',summer:'여름',autumn:'가을',winter:'겨울'};
const ruleNames={christmas:'매년 12.01–12.31',newyear:'매년 01.01–01.15',spring:'매년 03–05월',summer:'매년 06–08월',autumn:'매년 09–11월',winter:'매년 12–02월',dates:'지정 기간',always:'상시'};
function campaignActive(c,day=brandDay()){
 if(!c.enabled)return false;
 if(c.rule==='dates')return !!c.start&&!!c.end&&day>=c.start&&day<=c.end;
 const mo=+day.slice(5,7),d=+day.slice(8,10);
 return ({christmas:mo===12,newyear:mo===1&&d<=15,spring:mo>=3&&mo<=5,summer:mo>=6&&mo<=8,autumn:mo>=9&&mo<=11,winter:mo===12||mo<=2,always:true})[c.rule]||false;
}
const productPhotoCatalog = {
  "아메리카노": {
    "ice": "/brand/products/01-i-v59.webp",
    "hot": "/brand/products/01-h-v59.webp"
  },
  "카페라떼": {
    "ice": "/brand/products/02-i-v59.webp",
    "hot": "/brand/products/02-h-v59.webp"
  },
  "에스프레소": {
    "default": "/brand/products/03-d-v59.webp"
  },
  "카푸치노": {
    "ice": "/brand/products/04-i-v59.webp",
    "hot": "/brand/products/04-h-v59.webp"
  },
  "카페모카": {
    "ice": "/brand/products/05-i-v59.webp",
    "hot": "/brand/products/05-h-v59.webp"
  },
  "카라멜모카": {
    "ice": "/brand/products/06-i-v59.webp",
    "hot": "/brand/products/06-h-v59.webp"
  },
  "모카치노": {
    "ice": "/brand/products/07-i-v59.webp",
    "hot": "/brand/products/07-h-v59.webp"
  },
  "카라멜 마끼야또": {
    "ice": "/brand/products/08-i-v59.webp",
    "hot": "/brand/products/08-h-v59.webp"
  },
  "바닐라라떼": {
    "ice": "/brand/products/09-i-v59.webp",
    "hot": "/brand/products/09-h-v59.webp"
  },
  "카라멜라떼": {
    "ice": "/brand/products/10-i-v59.webp",
    "hot": "/brand/products/10-h-v59.webp"
  },
  "비엔나라떼": {
    "ice": "/brand/products/11-i-v59.webp",
    "hot": "/brand/products/11-h-v59.webp"
  },
  "마닐라라떼": {
    "ice": "/brand/products/12-i-v59.webp",
    "hot": "/brand/products/12-h-v59.webp"
  },
  "오곡라떼": {
    "ice": "/brand/products/13-i-v59.webp",
    "hot": "/brand/products/13-h-v59.webp"
  },
  "초코라떼": {
    "ice": "/brand/products/14-i-v59.webp",
    "hot": "/brand/products/14-h-v59.webp"
  },
  "녹차라떼": {
    "ice": "/brand/products/15-i-v59.webp",
    "hot": "/brand/products/15-h-v59.webp"
  },
  "카라멜밀크라떼": {
    "ice": "/brand/products/16-i-v59.webp",
    "hot": "/brand/products/16-h-v59.webp"
  },
  "홍차라떼": {
    "ice": "/brand/products/17-i-v59.webp",
    "hot": "/brand/products/17-h-v59.webp"
  },
  "민트초코라떼": {
    "ice": "/brand/products/18-i-v59.webp",
    "hot": "/brand/products/18-h-v59.webp"
  },
  "블루베리라떼": {
    "ice": "/brand/products/19-i-v59.webp",
    "hot": "/brand/products/19-h-v59.webp"
  },
  "쑥라떼": {
    "ice": "/brand/products/20-i-v59.webp",
    "hot": "/brand/products/20-h-v59.webp"
  },
  "미숫가루라떼": {
    "ice": "/brand/products/21-i-v59.webp",
    "hot": "/brand/products/21-h-v59.webp"
  },
  "모카프라푸치노": {
    "default": "/brand/products/22-d-v59.webp"
  },
  "녹차프라푸치노": {
    "default": "/brand/products/23-d-v59.webp"
  },
  "민트프라푸치노": {
    "default": "/brand/products/24-d-v59.webp"
  },
  "자바칩프라푸치노": {
    "default": "/brand/products/25-d-v59.webp"
  },
  "화이트프라푸치노": {
    "default": "/brand/products/26-d-v59.webp"
  },
  "아이스티": {
    "레몬": "/brand/products/27-a-v59.webp",
    "복숭아": "/brand/products/27-b-v59.webp"
  },
  "아이스 에톡": {
    "딸기": "/brand/products/28-a-v59.webp",
    "망고": "/brand/products/28-b-v59.webp",
    "블루베리": "/brand/products/28-c-v59.webp"
  },
  "딸기스무디": {
    "default": "/brand/products/29-d-v59.webp"
  },
  "망고스무디": {
    "default": "/brand/products/30-d-v59.webp"
  },
  "키위스무디": {
    "default": "/brand/products/31-d-v59.webp"
  },
  "요거트스무디": {
    "default": "/brand/products/32-d-v59.webp"
  },
  "블루베리스무디": {
    "default": "/brand/products/33-d-v59.webp"
  },
  "수제 레몬에이드": {
    "default": "/brand/products/34-d-v59.webp"
  },
  "수제 자몽에이드": {
    "default": "/brand/products/35-d-v59.webp"
  },
  "유자차": {
    "ice": "/brand/products/36-i-v59.webp",
    "hot": "/brand/products/36-h-v59.webp"
  },
  "수제 매실차": {
    "ice": "/brand/products/37-i-v59.webp",
    "hot": "/brand/products/37-h-v59.webp"
  },
  "수제 레몬차": {
    "ice": "/brand/products/38-i-v59.webp",
    "hot": "/brand/products/38-h-v59.webp"
  },
  "수제 자몽차": {
    "ice": "/brand/products/39-i-v59.webp",
    "hot": "/brand/products/39-h-v59.webp"
  },
  "수제 오미자차": {
    "ice": "/brand/products/40-i-v59.webp",
    "hot": "/brand/products/40-h-v59.webp"
  },
  "수제 대추생강차": {
    "ice": "/brand/products/41-i-v59.webp",
    "hot": "/brand/products/41-h-v59.webp"
  },
  "허니브래드": {
    "default": "/brand/products/42-d-v59.webp"
  },
  "크림치즈프레즐": {
    "default": "/brand/products/43-d-v59.webp"
  },
  "생크림&와플": {
    "default": "/brand/products/44-d-v59.webp"
  },
  "젤라또&와플": {
    "default": "/brand/products/45-d-v59.webp"
  },
  "크로크무슈": {
    "default": "/brand/products/46-d-v59.webp"
  }
};
function productPhoto(m,sel={},brand={photos:{}}){
 if(!m)return missingProductPhoto('상품 이미지');
 const groups=m.opts||[], values=Object.values(sel).flat();
 const temp=values.includes('HOT')?'hot':values.includes('ICE')?'ice':groups.some(g=>g.choices.some(c=>c.n==='ICE'))?'ice':'default';
 const photos=brand?.photos||{};
 const custom=photos[m.id+'-'+temp]||photos[m.id+'-default'];
 if(custom)return custom;
 const variants=productPhotoCatalog[m.name]||{};
 const flavorGroup=groups.find(g=>g.name==='맛');
 const flavor=flavorGroup?(values.find(v=>flavorGroup.choices.some(c=>c.n===v))||flavorGroup.choices[0]?.n):'';
 return variants[flavor||temp]||missingProductPhoto(m.name, flavor|| (temp==='default'?'':temp.toUpperCase()));
}
function missingProductPhoto(name,variant=''){
 const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800"><rect width="800" height="800" fill="#eee9df"/><circle cx="400" cy="310" r="80" fill="none" stroke="#b9b09e" stroke-width="2"/><path d="M365 284h70l-8 65h-54z M435 292h12q24 0 12 26l-24 5 M356 361h88" fill="none" stroke="#829087" stroke-width="4" stroke-linecap="round"/><text x="400" y="440" fill="#365344" font-size="30" text-anchor="middle" font-family="sans-serif">${xml(name)}</text><text x="400" y="484" fill="#657568" font-size="20" text-anchor="middle" font-family="sans-serif">${xml(variant)} · 사진 준비 중</text></svg>`);
}
const defaultCampaignArt={christmas:'christmas',newyear:'latte-hot',seollal:'tea',chuseok:'latte-hot',spring:'strawberry',summer:'lemon',autumn:'latte-hot',winter:'mocha'};
function campaignArt(c){const key=defaultCampaignArt[c.theme];return key&&c.image==='/brand/'+key+'.webp'?'/brand/'+c.theme+'-wide.webp':c.image||'/brand/latte-hot.webp';}
function campaignMobileArt(c){const key=defaultCampaignArt[c.theme];return key&&c.image==='/brand/'+key+'.webp'?'/brand/'+c.theme+'-mobile.webp':campaignArt(c);}
function bannerMarkup(c,controls='',action='',forceMobile=false){const mobile=campaignMobileArt(c);return `<section class="season-hero theme-${esc(c.theme)}" aria-label="${esc(c.label)}"><picture class="season-picture">${mobile&&mobile!==campaignArt(c)?`<source media="(max-width: 740px)" srcset="${esc(mobile)}">`: ''}<img class="season-art" src="${esc(forceMobile&&mobile?mobile:campaignArt(c))}" alt="" fetchpriority="high"/></picture><div class="season-shade"></div><div class="season-copy"><span class="season-kicker">${esc(c.label)}</span><h1>${esc(c.title).replace(/\n/g,'<br>')}</h1><p>${esc(c.desc)}</p>${action}</div>${controls}</section>`;}
