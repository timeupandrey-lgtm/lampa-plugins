/* World Streaming 1.0.0 — TMDB catalog, no playback sources or audio claims. */
(function(){
'use strict';
var id='world-streaming-menu';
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
var genres=[{title:'Все жанры',id:''},{title:'Комедии',id:'35'},{title:'Романтика (фильмы)',id:'10749',movie:true},{title:'Драмы',id:'18'},{title:'Документальные',id:'99'},{title:'Анимация',id:'16'},{title:'Ужасы (фильмы)',id:'27',movie:true},{title:'Фантастика (фильмы)',id:'878',movie:true}];
function select(title,items,callback,back){
 Lampa.Select.show({title:title,items:items,onSelect:callback,onBack:back});
}
function openMenu(){
 select('Мировые онлайн-кинотеатры v1.0.0',services,function(s){sections(s);},function(){Lampa.Controller.toggle('menu');});
}
function date(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function sections(s){
 var year=new Date().getFullYear();
 var items=[
 {title:'🎬 Новинки '+year+' — фильмы',type:'movie',mode:'year'},
 {title:'📺 Новинки '+year+' — сериалы',type:'tv',mode:'year'},
 {title:'Фильмы',type:'movie',mode:'popular'},
 {title:'Сериалы',type:'tv',mode:'popular'},
 {title:'Лучшие фильмы',type:'movie',mode:'top'},
 {title:'Лучшие сериалы',type:'tv',mode:'top'},
 {title:'Недавние премьеры — фильмы',type:'movie',mode:'recent'},
 {title:'Недавние премьеры — сериалы',type:'tv',mode:'recent'},
 {title:'Фильмы по жанрам',type:'movie',mode:'genre'},
 {title:'Сериалы по жанрам',type:'tv',mode:'genre'}
 ];
 select(s.title,items,function(c){
 if(c.mode==='genre'){
 select(c.title,genres.filter(function(g){return c.type==='movie'||!g.movie;}),function(g){openCatalog(s,c,g);},function(){sections(s);});
 }else openCatalog(s,c);
 },openMenu);
}
function openCatalog(s,c,g){
 var now=new Date(),year=now.getFullYear(),field=c.type==='movie'?'primary_release_date':'first_air_date';
 var url='discover/'+c.type+'?include_adult=false&watch_region=US&with_watch_monetization_types=flatrate&with_watch_providers='+s.ids+'&'+field+'.lte='+date(now);
 if(c.mode==='year')url+='&'+field+'.gte='+year+'-01-01';
 if(c.mode==='recent'){var past=new Date(now.getTime()-90*86400000);url+='&'+field+'.gte='+date(past);}
 if(c.mode==='top')url+='&vote_count.gte=100&sort_by=vote_average.desc';
 else if(c.mode==='recent')url+='&sort_by='+field+'.desc';
 else url+='&sort_by=popularity.desc';
 if(g&&g.id)url+='&with_genres='+g.id;
 Lampa.Activity.push({url:url,title:s.title+' — '+(g?g.title:c.title),component:'category_full',source:'tmdb',page:1});
}
function init(){
 if(typeof Lampa==='undefined'||typeof $==='undefined'||$('#'+id).length)return;
 var menu=$('.menu .menu__list').eq(0);if(!menu.length)return;
 var item=$('<li id="'+id+'" class="menu__item selector"><div class="menu__ico"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 22h8M12 18v4M10 8l5 3-5 3z"/></svg></div><div class="menu__text">Мировые онлайн-кинотеатры</div></li>');
 item.on('hover:enter',openMenu);menu.append(item);
}
if(typeof Lampa==='undefined')return;
if(window.appready)init();else Lampa.Listener.follow('app',function(e){if(e.type==='ready')init();});
})();
