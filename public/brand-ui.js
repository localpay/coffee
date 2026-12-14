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
function productPhoto(m,sel={},brand={photos:{}}){
 if(!m)return '/brand/latte-hot.webp';
 const temp=(Object.values(sel).flat().includes('HOT')?'hot':Object.values(sel).flat().includes('ICE')?'ice':(m.opts||[]).some(g=>g.choices.some(c=>c.n==='ICE'))?'ice':'default');
 const photos=brand?.photos||{}; if(photos[m.id+'-'+temp]||photos[m.id+'-default'])return photos[m.id+'-'+temp]||photos[m.id+'-default'];
 const n=m.name,cat=m.cat;let key='latte-'+(temp==='hot'?'hot':'ice');
 if(cat==='커피'){if(/아메리카노|에스프레소/.test(n))key='americano-'+(temp==='hot'||n==='에스프레소'?'hot':'ice');else if(/모카/.test(n))key=temp==='hot'?'mocha':'frappe';}
 else if(cat==='라떼'){if(/녹차|쑥/.test(n))key='matcha';else if(/초코/.test(n))key=temp==='hot'?'mocha':'frappe';}
 else if(cat==='프라푸치노')key='frappe';else if(cat==='에이드·스무디')key=/스무디|딸기|에톡/.test(n)?'strawberry':'lemon';else if(cat==='차')key=temp==='ice'?'lemon':'tea';else if(cat==='베이커리')key=/와플/.test(n)?'waffle':'toast';
 return '/brand/'+key+'.webp';
}
const defaultCampaignArt={christmas:'christmas',newyear:'latte-hot',seollal:'tea',chuseok:'latte-hot',spring:'strawberry',summer:'lemon',autumn:'latte-hot',winter:'mocha'};
function campaignArt(c){const key=defaultCampaignArt[c.theme];return key&&c.image==='/brand/'+key+'.webp'?'/brand/'+c.theme+'-wide.webp':c.image||'/brand/latte-hot.webp';}
function campaignMobileArt(c){const key=defaultCampaignArt[c.theme];return key&&c.image==='/brand/'+key+'.webp'?'/brand/'+c.theme+'-mobile.webp':campaignArt(c);}
function bannerMarkup(c,controls='',action='',forceMobile=false){const mobile=campaignMobileArt(c);return `<section class="season-hero theme-${esc(c.theme)}" aria-label="${esc(c.label)}"><picture class="season-picture">${mobile&&mobile!==campaignArt(c)?`<source media="(max-width: 740px)" srcset="${esc(mobile)}">`: ''}<img class="season-art" src="${esc(forceMobile&&mobile?mobile:campaignArt(c))}" alt="" fetchpriority="high"/></picture><div class="season-shade"></div><div class="season-copy"><span class="season-kicker">${esc(c.label)}</span><h1>${esc(c.title).replace(/\n/g,'<br>')}</h1><p>${esc(c.desc)}</p>${action}</div>${controls}</section>`;}
