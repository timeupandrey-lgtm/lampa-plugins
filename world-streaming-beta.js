/* World Streaming 1.4.1 Beta — TMDB catalog, no playback sources or audio claims. */
(function(){
'use strict';
var id='world-streaming-beta-menu';
var services=[
{title:'🌐 Все платформы',ids:'8|9|119|350|1899|337|2303|2616|15|386|387'},
{title:'Netflix',ids:'8'},
{title:'Amazon Prime Video',ids:'9|119'},
{title:'Apple TV',ids:'350'},
{title:'HBO Max',ids:'1899'},
{title:'Disney+',ids:'337'},
{title:'Paramount+',ids:'2303|2616'},
{title:'Hulu',ids:'15'},
{title:'Peacock',ids:'386|387'}
];
var ruServices=[{title:'Кинопоиск',names:['kinopoisk','кинопоиск']},{title:'Иви',names:['ivi','иви']},{title:'Okko',names:['okko','окко']},{title:'START',names:['start','старт']},{title:'PREMIER',names:['premier','премьер']},{title:'KION',names:['kion','кион']},{title:'Wink',names:['wink','more.tv']},{title:'Смотрим',names:['smotrim','смотрим']}];
ruServices.unshift({title:'🌐 Все российские кинотеатры',names:ruServices.reduce(function(a,s){return a.concat(s.names);},[])});
var chartSource='world_streaming_beta_chart';
var chartComponent='world_streaming_beta_ranked_grid';
function initChartComponent(){
 if(!Lampa.Component||!Lampa.Component.get||!Lampa.Component.add)return;
 var Base=Lampa.Component.get('category_full');
 if(!Base)return;
 Lampa.Component.add(chartComponent,function(object){
 var comp=new Base(object);
 comp.use({onAppend:function(item,data){
 if(!data.world_streaming_rank)return;
 var root=$(item.render(true));
 var view=root.find('.card__view').first();
 if(!view.length)view=root;
 view.css('position','relative');
 var season=String(data.world_streaming_season||'').match(/:\s*(?:Season|Part)\s*(\d+)$/i);
 var label=$('<div>').css({position:'absolute',left:'0.35em',top:'0.35em',zIndex:5,background:'rgba(0,0,0,.85)',color:'#fff',padding:'.25em .5em',borderRadius:'.25em',fontWeight:'bold',pointerEvents:'none'}).text('#'+data.world_streaming_rank+(season?' · Сезон '+season[1]:''));
 view.append(label);
 }});
 return comp;
 });
}

function initChartSource(){
 if(Lampa.Api.sources[chartSource])return;
 Lampa.Api.sources[chartSource]={
 clear:function(){},
 list:function(p,done,fail){
 if(p.page>1){done({results:[],page:p.page,total_pages:1});return;}
 var req=new Lampa.Reguest();
 var cacheReq=new Lampa.Reguest();
 var day=Math.floor(Date.now()/86400000);
 function live(){
 req.silent('https://timeupandrey-lgtm.github.io/lampa-plugins/data/netflix.json?week='+Math.floor(Date.now()/86400000),function(data){
 var rows=(data.charts||{})[p.url]||[],out=[],i=0,active=0,finished=0;
 var type=p.url.indexOf('TV')===0?'tv':'movie',api=Lampa.Api.sources.tmdb;
 var key='world_streaming_134_'+p.url;
 var cached=Lampa.Storage.get(key,{});
 if(cached.week===data.week && cached.results && cached.results.length===rows.length){done({results:cached.results,page:1,total_pages:1});return;}
 function norm(x){return String(x||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]/gu,'');}
 function pump(){
 if(finished===rows.length){
 var result=out.filter(Boolean);
 if(result.length){Lampa.Storage.set(key,{week:data.week,results:result});done({results:result,page:1,total_pages:1,total_results:result.length});}else fail();
 return;
 }
 while(active<3&&i<rows.length){var pos=i++;active++;resolve(rows[pos],pos);}
 }
 function resolve(row,pos){
 var ended=false;
 function finish(m){if(ended)return;ended=true;if(m&&m.id){m.source='tmdb';m.media_type=type;m.world_streaming_rank=row.rank;m.world_streaming_season=row.season||'';out[pos]=m;}active--;finished++;pump();}
 function details(m){api.get(type+'/'+m.id,{},function(local){finish(Object.assign({},m,local));},function(){finish(m);});}
 var fixed=type==='movie'&&data.week==='2026-11-22'?{"drseussthegrinch":"tt2709692","obsession":"tt37287335"}:{};
 var imdb=fixed[norm(row.title)];
 function search(lang,cb){api.get('search/'+type+'?query='+encodeURIComponent(row.title),lang?{langs:lang}:{},function(res){cb((res.results||[]).filter(function(m){return [m.original_title,m.original_name,m.title,m.name].some(function(n){return norm(n)===norm(row.title);});}));},function(){cb([]);});}
 function fallback(){search('',function(matches){if(matches.length===1){details(matches[0]);return;}search('en-US',function(en){if(en.length===1){details(en[0]);return;}var found=[],j=0;function verify(){if(j>=en.length){if(found.length===1)details(found[0]);else finish();return;}var m=en[j++];api.get(type+'/'+m.id+'/watch/providers',{},function(d){var regions=d.results||{};if(Object.keys(regions).some(function(k){return (regions[k].flatrate||[]).some(function(v){return v.provider_id===8;});}))found.push(m);verify();},verify);}verify();});});}
 if(imdb){api.get('find/'+imdb+'?external_source=imdb_id',{},function(d){var m=(d.movie_results||[])[0];if(m)details(m);else fallback();},fallback);}else fallback();
 }
 if(rows.length)pump();else fail();
 },fail);
 }
 cacheReq.silent('https://timeupandrey-lgtm.github.io/lampa-plugins/data/netflix-cards.json?day='+day,function(data){
 var rows=(data.charts||{})[p.url]||[];
 var age=Date.now()-Date.parse(data.week);
 if(rows.length!==10||!isFinite(age)||age>15*86400000){live();return;}
 var cards=rows.filter(function(r){return r.status==='resolved'&&r.card&&r.card.id;}).map(function(r){return Object.assign({},r.card,{world_streaming_rank:r.rank,world_streaming_season:r.season||''});});
 if(cards.length!==10){live();return;}
 done({results:cards,page:1,total_pages:1,total_results:cards.length});
 },live);
 }
 };
}
var kpSource='world_streaming_beta_kp';
var kpPreview=null;
function loadKpPreview(done,fail){
 if(kpPreview){done(kpPreview);return;}
 var req=new Lampa.Reguest();
 req.silent('https://timeupandrey-lgtm.github.io/lampa-plugins/data/kinopoisk-beta.json?day='+Math.floor(Date.now()/86400000),function(data){
 if(!data||!data.collections){fail();return;}
 kpPreview=data;done(data);
 },fail);
}
function initKpSource(){
 Lampa.Api.sources[kpSource]={clear:function(){},list:function(p,done,fail){
 loadKpPreview(function(data){
 var entry=data.collections[p.url];
 if(!entry||!Array.isArray(entry.results)){fail();return;}
 var all=entry.results.filter(function(c){return c.id&&c.source==='tmdb'&&c.match_method!=='title_candidate';});
 var page=Number(p.page)||1;
 done({results:all.slice((page-1)*20,page*20),page:page,total_pages:Math.max(1,Math.ceil(all.length/20)),total_results:all.length});
 },fail);
 }};
}
function kpMenu(){
 var items=[{title:'Популярное по версии Кинопоиска',key:'popular'},{title:'ТОП-250 фильмов — Кинопоиск',key:'movies250'},{title:'ТОП-250 сериалов — Кинопоиск',key:'tv250'},{title:'Российские новинки',key:'russian_new'}];
 select('Подборки Кинопоиска',items,function(c){
 loadKpPreview(function(data){
 var entry=data.collections[c.key];
 if(!entry||!entry.results||!entry.results.length){Lampa.Noty.show('Подборка пока не готова');return;}
 Lampa.Activity.push({url:c.key,title:c.title+(entry.complete===true?'':' — тестовая выборка'),component:(Lampa.Component&&Lampa.Component.get&&Lampa.Component.get(chartComponent)?chartComponent:'category_full'),source:kpSource,page:1});
 },function(){Lampa.Noty.show('Подборки Кинопоиска пока не опубликованы');});
 },openMenu);
}
function initKpRatings(){
 Lampa.Listener.follow('full',function(e){
 if(e.type!=='complite'||!e.data||!e.data.movie)return;
 var m=e.data.movie;
 if(m.source&&m.source!=='tmdb')return;
 var kind=m.media_type||(m.name||m.original_name?'tv':'movie');
 if(!m.id)return;
 var activity=e.object&&e.object.activity;
 if(!activity||typeof activity.render!=='function')return;
 loadKpPreview(function(data){
 var score=(data.ratings||{})[kind+':'+m.id];
 if(!score)return;
 var render=activity.render();
 ['kp','imdb'].forEach(function(k){
 var value=Number(score[k]);
 if(value>0&&value<=10)$(render).find('.rate--'+k).removeClass('hide').find('> div').eq(0).text(value.toFixed(1));
 });
 },function(){});
 });
}
function netflixCharts(s){
 var items=[{title:'Фильмы — англоязычные',key:'Films (English)'},{title:'Фильмы — неанглоязычные',key:'Films (Non-English)'},{title:'Сериалы — англоязычные',key:'TV (English)'},{title:'Сериалы — неанглоязычные',key:'TV (Non-English)'}];
 select('Netflix — официальный недельный ТОП-10',items,function(c){
 Lampa.Activity.push({url:c.key,title:'Netflix — '+c.title+' (официальный ТОП-10)',component:(Lampa.Component&&Lampa.Component.get&&Lampa.Component.get(chartComponent)?chartComponent:'category_full'),source:chartSource,page:1});
 },function(){sections(s);});
}
var genres=[{title:'Все жанры',id:''},{title:'Комедии',id:'35'},{title:'Романтика (фильмы)',id:'10749',movie:true},{title:'Драмы',id:'18'},{title:'Документальные',id:'99'},{title:'Анимация',id:'16'},{title:'Ужасы (фильмы)',id:'27',movie:true},{title:'Фантастика (фильмы)',id:'878',movie:true}];
function select(title,items,callback,back){
 Lampa.Select.show({title:title,items:items,onSelect:callback,onBack:back});
}
function openMenu(){
 select('Мировые онлайн-кинотеатры v1.4.1 Beta',[{title:'🌍 Зарубежные кинотеатры',region:'US'},{title:'🇷🇺 Российские кинотеатры',region:'RU'},{title:'⭐ Подборки Кинопоиска (бета)',region:'KP'}],function(group){
 if(group.region==='KP'){kpMenu();return;}
 if(group.region==='US')select(group.title,services,function(s){sections(s);},openMenu);
 else select(group.title,ruServices,function(s){sections(s);},openMenu);
 },function(){Lampa.Controller.toggle('menu');});
}
function getRuIds(s,type,done){
 var api=Lampa.Api.sources.tmdb;
 api.get('watch/providers/'+type+'?watch_region=RU',{},function(data){
 var ids=(data.results||[]).filter(function(p){var n=(p.provider_name||'').toLowerCase();return s.names.some(function(x){return n===x||n.indexOf(x+' ')===0;});}).map(function(p){return p.provider_id;});
 if(ids.length)done(ids.join('|'));else Lampa.Noty.show('TMDB не содержит каталог '+s.title+' для этого типа контента');
 },function(){Lampa.Noty.show('Не удалось загрузить список российских платформ');});
}
function date(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function sections(s){
 var year=new Date().getFullYear();
 var items=[
 {title:'📅 Новинки по годам',mode:'years'},
 {title:'Фильмы',type:'movie',mode:'popular'},
 {title:'Сериалы',type:'tv',mode:'popular'},
 {title:'Лучшие фильмы',type:'movie',mode:'top'},
 {title:'Лучшие сериалы',type:'tv',mode:'top'},
 {title:'Недавние премьеры — фильмы',type:'movie',mode:'recent'},
 {title:'Недавние премьеры — сериалы',type:'tv',mode:'recent'},
 {title:'Фильмы по жанрам',type:'movie',mode:'genre'},
 {title:'Сериалы по жанрам',type:'tv',mode:'genre'}
 ];
 if(s.title==='Netflix')items.unshift({title:'🔥 Официальный ТОП-10 Netflix',mode:'netflix'});
 select(s.title,items,function(c){
 if(c.mode==='netflix'){netflixCharts(s);}
 else if(c.mode==='years'){years(s);}
 else if(c.mode==='genre'){
 select(c.title,genres.filter(function(g){return c.type==='movie'||!g.movie;}),function(g){openCatalog(s,c,g);},function(){sections(s);});
 }else openCatalog(s,c);
 },openMenu);
}
function years(s){
 var current=new Date().getFullYear(), items=[];
 for(var y=current;y>=2000;y--)items.push({title:String(y)+(y===current?' — текущий год':''),year:y});
 select(s.title+' — Новинки по годам',items,function(item){
 var y=item.year;
 select(s.title+' — '+y,[{title:'🎬 Фильмы '+y,type:'movie',mode:'year',year:y},{title:'📺 Сериалы '+y,type:'tv',mode:'year',year:y}],function(c){openCatalog(s,c);},function(){years(s);});
 },function(){sections(s);});
}
function openCatalog(s,c,g){
 if(s.names){getRuIds(s,c.type,function(ids){loadCatalog({title:s.title,ids:ids,region:'RU'},c,g);});}
 else loadCatalog(s,c,g);
}
function loadCatalog(s,c,g){
 var now=new Date(),year=now.getFullYear(),field=c.type==='movie'?'primary_release_date':'first_air_date';
 var url='discover/'+c.type+'?include_adult=false&watch_region='+(s.region||'US')+'&with_watch_monetization_types=flatrate&with_watch_providers='+s.ids+'&'+field+'.lte='+date(now);
 if(c.mode==='year'){var selected=c.year||year;url=url.replace(field+'.lte='+date(now),field+'.lte='+(selected===year?date(now):selected+'-12-31'));url+='&'+field+'.gte='+selected+'-01-01';}
 if(c.mode==='recent'){var past=new Date(now.getTime()-90*86400000);url+='&'+field+'.gte='+date(past);}
 if(c.mode==='top')url+='&vote_count.gte=100&sort_by=vote_average.desc';
 else if(c.mode==='recent')url+='&sort_by='+field+'.desc';
 else url+='&sort_by=popularity.desc';
 if(g&&g.id)url+='&with_genres='+g.id;
 Lampa.Activity.push({url:url,title:s.title+' — '+(g?g.title:c.title),component:'category_full',source:'tmdb',page:1});
}
function init(){
 if(typeof Lampa==='undefined'||typeof $==='undefined'||$('#'+id).length)return;
 initChartSource();
 initChartComponent();
 initKpSource();
 initKpRatings();
 var menu=$('.menu .menu__list').eq(0);if(!menu.length)return;
 var item=$('<li id="'+id+'" class="menu__item selector"><div class="menu__ico"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 22h8M12 18v4M10 8l5 3-5 3z"/></svg></div><div class="menu__text">Мировые онлайн-кинотеатры Beta</div></li>');
 item.on('hover:enter',openMenu);menu.append(item);
}
if(typeof Lampa==='undefined')return;
if(window.appready)init();else Lampa.Listener.follow('app',function(e){if(e.type==='ready')init();});
})();
