/* Holiday Lampa 1.0.2 — TMDB catalog only, no playback sources. */
(function () {
    'use strict';
    var menuId = 'holiday-lampa-menu';
    var now = new Date();
    var year = now.getFullYear();
    var date = year + '-' + ('0' + (now.getMonth()+1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
    var base = 'discover/movie?include_adult=false&with_keywords=207317&without_genres=27,53,80&primary_release_date.lte=' + date;
    var categories = [
        {title:'Диагностика: популярные фильмы', test:'movie/popular'},
        {title:'Диагностика: Рождество без фильтров', test:'discover/movie?with_keywords=207317'},
        {title:'Новогодние новинки', query:'&primary_release_date.gte='+(year-2)+'-01-01&sort_by=popularity.desc'},
        {title:'Рождественские романтические комедии', query:'&with_genres=35,10749&sort_by=popularity.desc'},
        {title:'Уютное зимнее кино', query:'&with_genres=35|10749|10751&sort_by=vote_average.desc&vote_count.gte=30'},
        {title:'Российское праздничное кино', query:'&with_original_language=ru&sort_by=popularity.desc'},
        {title:'Зарубежная классика', query:'&with_original_language=en&primary_release_date.lte=2010-12-31&vote_count.gte=100&sort_by=vote_average.desc'},
        {title:'Малоизвестные праздничные фильмы', query:'&with_genres=35|10749&vote_count.gte=15&vote_count.lte=200&vote_average.gte=6&sort_by=vote_average.desc'}
    ];
    function openMenu() {
        Lampa.Select.show({title:'Новогоднее кино v1.0.2', items:categories.map(function(c){return {title:c.title, query:c.query,test:c.test};}), onSelect:function(c){
            if(c.test){ Lampa.Activity.push({url:c.test,title:c.title,component:'category_full',source:'tmdb',page:1}); return; }
            var url=base;
            if(c.query.indexOf('primary_release_date.lte=')!==-1) url=url.replace('&primary_release_date.lte='+date,'');
            var parts=(url+c.query).split('?');
            var filter={};
            parts[1].split('&').forEach(function(p){var i=p.indexOf('=');if(i>0)filter[p.slice(0,i)]=p.slice(i+1);});
            Lampa.Activity.push({url:url+c.query,title:c.title+' (1.0.2)',component:'category_full',source:'tmdb',page:1});
        },onBack:function(){Lampa.Controller.toggle('menu');}});
    }
    function init() {
        if(typeof Lampa==='undefined'||typeof $==='undefined'||$('#'+menuId).length) return;
        var menu=$('.menu .menu__list').eq(0);
        if(!menu.length) return;
        var item=$('<li id="'+menuId+'" class="menu__item selector"><div class="menu__ico"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 2 7 9h3l-5 6h4l-5 5h16l-5-5h4l-5-6h3L12 2zM12 20v3"/></svg></div><div class="menu__text">Новогоднее кино v1.0.2</div></li>');
        item.on('hover:enter',openMenu);
        menu.append(item);
    }
    if(typeof Lampa==='undefined') return;
    if(window.appready) init();
    else Lampa.Listener.follow('app',function(e){if(e.type==='ready') init();});
})();
