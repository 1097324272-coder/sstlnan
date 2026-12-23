(function () {
  'use strict';

  if (!Promise.allSettled) {
    Promise.allSettled = function (iterable) {
      return Promise.all(Array.prototype.map.call(iterable, function (p) {
        return Promise.resolve(p).then(
          function (v) { return { status: 'fulfilled', value: v }; },
          function (e) { return { status: 'rejected', reason: e }; }
        );
      }));
    };
  }

  var LS = { sources: 'sstlnan.sources.v1', history: 'sstlnan.history.v1', favorites: 'sstlnan.favorites.v1' };
  var CATS = { movie: '电影', tv: '剧集', anime: '动漫', short: '短剧' };
  var FREE_CATEGORIES = [
    { id: 'all', name: '全部' },
    { id: 'movie', name: '电影' },
    { id: 'tv', name: '电视剧' },
    { id: 'anime', name: '动漫' },
    { id: 'short', name: '短剧' },
    { id: 'doc', name: '纪录片' }
  ];
  var FREE_RESOURCES = [
    { category: 'movie', title: '经典电影资料库', source: 'Internet Archive', type: '开放媒体库', desc: '收录经典电影与历史影像。每部作品的版权状态、下载权限和地区限制都需要单独核对。', url: 'https://archive.org/details/feature_films' },
    { category: 'movie', title: 'Wikimedia 电影与视频', source: 'Wikimedia Commons', type: '开放授权检索', desc: '检索可自由再利用的视频文件；打开具体文件页查看作者、许可和署名要求。', url: 'https://commons.wikimedia.org/w/index.php?search=feature+film&title=Special:MediaSearch&type=video' },
    { category: 'tv', title: '央视网节目与剧集', source: '央视网', type: '官方平台观看', desc: '官方节目入口，具体内容是否免费、是否支持外部播放以节目页面规则为准。', url: 'https://tv.cctv.com/' },
    { category: 'tv', title: 'Internet Archive 电视资料', source: 'Internet Archive', type: '资料检索', desc: '可查找历史电视影像和公共资料；不要把馆藏存在等同于每个节目都可自由再发布。', url: 'https://archive.org/details/television' },
    { category: 'anime', title: 'Blender 开放动画电影', source: 'Blender Studio', type: '开放作品目录', desc: '官方开放动画作品。各作品许可可能不同，复用或下载前请查看作品的具体授权说明。', url: 'https://studio.blender.org/films/' },
    { category: 'anime', title: 'Wikimedia 动画视频', source: 'Wikimedia Commons', type: '开放授权检索', desc: '查找动画类视频文件，逐条确认许可、作者署名和允许的使用方式。', url: 'https://commons.wikimedia.org/w/index.php?search=animation&title=Special:MediaSearch&type=video' },
    { category: 'short', title: 'Blender 创作短片', source: 'Blender Studio', type: '开放作品目录', desc: '包含多部动画短片和创作项目；是否可在第三方 APP 内播放需按作品许可确认。', url: 'https://studio.blender.org/films/' },
    { category: 'short', title: '开放授权短片检索', source: 'Wikimedia Commons', type: '开放授权检索', desc: '按短片关键词检索视频；必须逐条查看文件页的版权和许可说明。', url: 'https://commons.wikimedia.org/w/index.php?search=short+film&title=Special:MediaSearch&type=video' },
    { category: 'doc', title: 'NASA 影像与视频资料库', source: 'NASA', type: '官方媒体资料库', desc: '航天、地球与科学影像。NASA 素材通常可按其媒体使用指引使用，但需留意第三方内容、标识和人物权利等例外。', url: 'https://images.nasa.gov/' },
    { category: 'doc', title: 'Wikimedia 纪录片视频', source: 'Wikimedia Commons', type: '开放授权检索', desc: '可搜索纪录片与教育视频，打开单个文件页核对许可和署名条件。', url: 'https://commons.wikimedia.org/w/index.php?search=documentary&title=Special:MediaSearch&type=video' }
  ];
  var ANILIST_URL = 'https://graphql.anilist.co';
  var TVMAZE_BASE = 'https://api.tvmaze.com';
  var ANILIST_QUERY = 'query($page:Int,$perPage:Int,$search:String,$sort:[MediaSort]){Page(page:$page,perPage:$perPage){media(type:ANIME,isAdult:false,search:$search,sort:$sort){id title{romaji english native} coverImage{extraLarge large} bannerImage description(asHtml:false) averageScore episodes seasonYear status format genres}}}';

  var state = {
    tab: 'home',
    freeCategory: 'all',
    overlays: [],
    modalStack: [],
    media: new Map(),
    homeData: null,
    homeLoading: false,
    searchQuery: '',
    searchState: null,
    searchSeq: 0,
    sources: loadJSON(LS.sources, []),
    history: loadJSON(LS.history, []),
    favorites: loadJSON(LS.favorites, []),
    shortsIO: null,
    shortsActivate: null
  };
  state.favorites = Array.isArray(state.favorites) ? state.favorites.filter(function (x) { return x && x.key && x.title; }) : [];
  state.favorites.forEach(function (item) { state.media.set(item.key, item); });
  var apiCache = new Map();
  var toastTimer = null;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var val = JSON.parse(raw);
      return val == null ? fallback : val;
    } catch (e) { return fallback; }
  }
  function saveSources() {
    try { localStorage.setItem(LS.sources, JSON.stringify(state.sources)); }
    catch (e) { toast('保存失败：本机存储空间不足'); }
  }
  function saveHistory() {
    try { localStorage.setItem(LS.history, JSON.stringify(state.history)); } catch (e) {}
  }
  function uid(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function safeUrl(u) {
    if (!u) return '';
    try {
      var x = new URL(String(u).trim());
      if (x.protocol === 'http:' || x.protocol === 'https:') return x.href;
      return '';
    } catch (e) { return ''; }
  }
  function shortHost(u) {
    try { return new URL(u).host || '片源'; } catch (e) { return '片源'; }
  }
  function stripHtml(html) {
    if (!html) return '';
    try {
      var doc = new DOMParser().parseFromString(String(html), 'text/html');
      return (doc.body.textContent || '').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    } catch (e) {
      return String(html).replace(/<[^>]*>/g, ' ').trim();
    }
  }
  function errMsg(err) {
    var m = (err && err.message) ? err.message : String(err || '未知错误');
    if (/Failed to fetch|NetworkError|Load failed|network/i.test(m)) return '网络不可用或请求被拦截';
    return m.replace(/^Error:\s*/i, '');
  }
  function fmtTime(ts) {
    try {
      var d = new Date(ts);
      var p = function (n) { return n < 10 ? '0' + n : '' + n; };
      return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    } catch (e) { return ''; }
  }
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  /* ---------- network ---------- */
  function fetchJson(url, options, timeout) {
    options = options || {};
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var opts = Object.assign({}, options);
    if (ctrl) opts.signal = ctrl.signal;
    opts.headers = Object.assign({ 'Accept': 'application/json' }, options.headers || {});
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        if (ctrl) { try { ctrl.abort(); } catch (e) {} }
        reject(new Error('请求超时，请检查网络'));
      }, timeout || 15000);
      fetch(url, opts).then(function (res) {
        if (!res.ok) {
          if (!done) { done = true; clearTimeout(timer); reject(new Error('HTTP ' + res.status)); }
          return null;
        }
        return res.json();
      }).then(function (data) {
        if (data === null || done) return;
        done = true;
        clearTimeout(timer);
        resolve(data);
      }).catch(function (err) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (err && err.name === 'AbortError') reject(new Error('请求超时，请检查网络'));
        else reject(err);
      });
    });
  }
  function cachedGet(url, ttl) {
    var now = Date.now();
    var hit = apiCache.get(url);
    if (hit && hit.exp > now) return Promise.resolve(hit.data);
    return fetchJson(url).then(function (data) {
      apiCache.set(url, { data: data, exp: now + (ttl || 600000) });
      return data;
    });
  }
  function anilistFetch(variables) {
    return fetchJson(ANILIST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: ANILIST_QUERY, variables: variables })
    });
  }

  function tvmazeShow(show) {
    if (!show || show.id == null) return null;
    var img = show.image || {};
    var item = {
      key: 'tvmaze:' + show.id,
      provider: 'tvmaze',
      id: show.id,
      title: show.name || '未命名',
      subtitle: [show.premiered ? show.premiered.slice(0, 4) : '', (show.genres && show.genres[0]) || '', show.language || ''].filter(Boolean).join(' · '),
      poster: img.medium || img.original || '',
      banner: img.original || img.medium || '',
      year: show.premiered ? show.premiered.slice(0, 4) : '',
      rating: show.rating && show.rating.average ? show.rating.average : '',
      genres: show.genres || [],
      overview: stripHtml(show.summary || ''),
      status: show.status || '',
      episodes: 0,
      official: show.officialSite || show.url || '',
      badge: '剧集',
      kind: 'tv'
    };
    state.media.set(item.key, item);
    return item;
  }

  function anilistItem(m) {
    if (!m || m.id == null) return null;
    var t = m.title || {};
    var title = t.native || t.romaji || t.english || '未命名';
    var alt = [t.romaji, t.english].filter(function (x) { return x && x !== title; }).join(' / ');
    var cover = m.coverImage || {};
    var item = {
      key: 'anilist:' + m.id,
      provider: 'anilist',
      id: m.id,
      title: title,
      subtitle: [alt, m.seasonYear || '', (m.genres && m.genres[0]) || ''].filter(Boolean).join(' · '),
      poster: cover.extraLarge || cover.large || '',
      banner: m.bannerImage || cover.extraLarge || cover.large || '',
      year: m.seasonYear ? String(m.seasonYear) : '',
      rating: m.averageScore ? m.averageScore : '',
      genres: m.genres || [],
      overview: stripHtml(m.description || ''),
      status: m.status || '',
      episodes: m.episodes || 0,
      official: 'https://anilist.co/anime/' + m.id,
      badge: '动漫',
      kind: 'anime'
    };
    state.media.set(item.key, item);
    return item;
  }

  function loadTVMazeTop() {
    return cachedGet(TVMAZE_BASE + '/shows?page=0', 30 * 60 * 1000).then(function (shows) {
      if (!Array.isArray(shows)) throw new Error('返回数据异常');
      return shows
        .filter(function (s) { return s && s.image && s.name; })
        .sort(function (a, b) {
          return ((b.weight || 0) - (a.weight || 0)) ||
            (((b.rating && b.rating.average) || 0) - ((a.rating && a.rating.average) || 0));
        })
        .slice(0, 12)
        .map(tvmazeShow)
        .filter(Boolean);
    });
  }
  function loadAniListTrending() {
    return anilistFetch({ page: 1, perPage: 12, sort: ['TRENDING_DESC'] }).then(function (data) {
      var list = data && data.data && data.data.Page && data.data.Page.media;
      if (!Array.isArray(list)) throw new Error('返回数据异常');
      return list.map(anilistItem).filter(Boolean);
    });
  }
  function searchTVMaze(q) {
    return cachedGet(TVMAZE_BASE + '/search/shows?q=' + encodeURIComponent(q), 5 * 60 * 1000).then(function (data) {
      if (!Array.isArray(data)) throw new Error('返回数据异常');
      return data.slice(0, 12)
        .map(function (x) { return x && x.show ? tvmazeShow(x.show) : null; })
        .filter(Boolean);
    });
  }
  function searchAniList(q) {
    return anilistFetch({ page: 1, perPage: 12, search: q, sort: ['SEARCH_MATCH'] }).then(function (data) {
      var list = data && data.data && data.data.Page && data.data.Page.media;
      if (!Array.isArray(list)) throw new Error('返回数据异常');
      return list.map(anilistItem).filter(Boolean);
    });
  }

  /* ---------- sources / history ---------- */
  function findSource(id) {
    for (var i = 0; i < state.sources.length; i++) {
      if (state.sources[i].id === id) return state.sources[i];
    }
    return null;
  }
  function sourcesForMedia(key) {
    return state.sources.filter(function (s) { return s.mediaKey === key; });
  }
  function isFavorite(key) {
    return state.favorites.some(function (item) { return item.key === key; });
  }
  function toggleFavorite(item) {
    if (!item || !item.key) return;
    if (isFavorite(item.key)) {
      state.favorites = state.favorites.filter(function (x) { return x.key !== item.key; });
      toast('已取消收藏');
    } else {
      state.favorites.unshift({
        key: item.key, provider: item.provider, id: item.id, title: item.title,
        subtitle: item.subtitle || '', poster: item.poster || '', banner: item.banner || '',
        year: item.year || '', rating: item.rating || '', genres: item.genres || [],
        overview: item.overview || '', status: item.status || '', episodes: item.episodes || 0,
        official: item.official || '', badge: item.badge || '', kind: item.kind || 'tv'
      });
      toast('已加入收藏');
    }
    try { localStorage.setItem(LS.favorites, JSON.stringify(state.favorites)); } catch (e) { toast('收藏保存失败'); }
    refreshOpenDetails();
    if (state.tab === 'mine') renderMine();
  }
  function deleteSource(id) {
    var s = findSource(id);
    if (!s) return;
    if (!window.confirm('删除“' + s.title + '”？\n只会移除本机记录，不会删除云端文件。')) return;
    state.sources = state.sources.filter(function (x) { return x.id !== id; });
    saveSources();
    toast('已删除');
    renderCurrentTab();
    refreshOpenDetails();
  }
  function addHistory(source) {
    var previous = state.history.find(function (h) { return h.sourceId === source.id; });
    state.history = state.history.filter(function (h) { return h.sourceId !== source.id; });
    state.history.unshift({
      sourceId: source.id,
      title: source.title,
      time: Date.now(),
      currentTime: previous && Number(previous.currentTime) > 0 ? Number(previous.currentTime) : 0,
      duration: previous && Number(previous.duration) > 0 ? Number(previous.duration) : 0
    });
    if (state.history.length > 30) state.history.length = 30;
    saveHistory();
  }
  function savePlaybackProgress(sourceId, video, force) {
    if (!sourceId || !video || !isFinite(video.currentTime)) return;
    var now = Date.now();
    var last = Number(video.dataset.lastProgressSave || 0);
    if (!force && now - last < 5000) return;
    video.dataset.lastProgressSave = String(now);
    var entry = state.history.find(function (h) { return h.sourceId === sourceId; });
    if (!entry) {
      entry = { sourceId: sourceId, title: (findSource(sourceId) || {}).title || '', time: now };
      state.history.unshift(entry);
    }
    entry.currentTime = Math.max(0, video.currentTime || 0);
    entry.duration = isFinite(video.duration) ? Math.max(0, video.duration) : 0;
    entry.time = now;
    saveHistory();
  }

  /* ---------- tabs ---------- */
  function pauseAllVideos() {
    $$('video').forEach(function (v) { try { v.pause(); } catch (e) {} });
  }
  function teardownShorts() {
    if (state.shortsIO) { try { state.shortsIO.disconnect(); } catch (e) {} state.shortsIO = null; }
    state.shortsActivate = null;
  }
  function switchTab(tab) {
    if (state.tab === 'shorts') teardownShorts();
    pauseAllVideos();
    state.tab = tab;
    document.body.className = 'tab-' + tab;
    $$('#tabbar .tab').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    var view = $('#view');
    view.scrollTop = 0;
    renderTopbar();
    if (tab === 'home') renderHome(false);
    else if (tab === 'shorts') renderShorts();
    else if (tab === 'free') renderFreeLibrary();
    else if (tab === 'search') renderSearch();
    else if (tab === 'mine') renderMine();
  }
  function renderCurrentTab() {
    if (state.tab === 'home') {
      if (state.homeData) renderHomeSections(state.homeData);
      else renderHome(false);
    } else if (state.tab === 'shorts') renderShorts();
    else if (state.tab === 'free') renderFreeLibrary();
    else if (state.tab === 'search') renderSearchResults();
    else if (state.tab === 'mine') renderMine();
  }
  function renderTopbar() {
    var actions = $('#topbar-actions');
    if (!actions) return;
    if (state.tab === 'home') {
      actions.innerHTML = '<button class="icon-btn" data-action="home-refresh" title="刷新">↻</button>';
    } else if (state.tab === 'shorts') {
      actions.innerHTML = '<button class="icon-btn" data-action="add-short-source" title="添加短剧">＋</button>';
    } else if (state.tab === 'mine') {
      actions.innerHTML = '<button class="icon-btn" data-action="add-source" title="添加片源">＋</button>';
    } else {
      actions.innerHTML = '';
    }
  }

  /* ---------- home ---------- */
  function welcomeHtml() {
    return '<div class="welcome">' +
      '<div class="welcome-kicker">PERSONAL MEDIA HUB</div>' +
      '<div class="welcome-title">好片，自在流动</div>' +
      '<div class="welcome-sub">公开元数据 + 你自己的合法片源</div>' +
      '</div>';
  }
  function homeSkeleton() {
    var cards = '<div class="skel skel-card"></div>'.repeat(4);
    return welcomeHtml() +
      '<div class="section"><div class="section-head"><h2>剧集热播</h2></div><div class="skel-row">' + cards + '</div></div>' +
      '<div class="section"><div class="section-head"><h2>动漫热门</h2></div><div class="skel-row">' + cards + '</div></div>';
  }
  function sectionHtml(title, items, emptyText, err) {
    if (err && (!items || !items.length)) {
      return '<div class="section"><div class="section-head"><h2>' + esc(title) + '</h2></div>' +
        '<div class="section-err">' + esc(err) + ' <button class="link-btn" data-action="home-refresh">重试</button></div></div>';
    }
    if (!items || !items.length) {
      return '<div class="section"><div class="section-head"><h2>' + esc(title) + '</h2></div>' +
        '<div class="section-empty">' + esc(emptyText) + '</div></div>';
    }
    return '<div class="section"><div class="section-head"><h2>' + esc(title) + '</h2><span>' + items.length + ' 部</span></div>' +
      '<div class="hscroll">' + items.map(cardHtml).join('') + '</div></div>';
  }
  function cardHtml(item) {
    var poster = safeUrl(item.poster);
    return '<button class="card" data-action="open-media" data-key="' + esc(item.key) + '">' +
      '<div class="card-poster-wrap">' +
      (poster ? '<img class="card-poster" loading="lazy" data-fallback="' + esc((item.title || '?').slice(0, 1)) + '" src="' + esc(poster) + '" alt="">' : '<div class="card-poster card-poster-empty">' + esc((item.title || '?').slice(0, 1)) + '</div>') +
      (item.badge ? '<span class="card-badge">' + esc(item.badge) + '</span>' : '') +
      (item.rating ? '<span class="card-rating">★ ' + esc(item.rating) + '</span>' : '') +
      '</div>' +
      '<div class="card-title">' + esc(item.title) + '</div>' +
      '<div class="card-sub">' + esc(item.subtitle || '') + '</div>' +
      '</button>';
  }
  function sourceCardHtml(s) {
    var poster = safeUrl(s.poster);
    return '<button class="card" data-action="play-source" data-id="' + esc(s.id) + '">' +
      '<div class="card-poster-wrap">' +
      (poster ? '<img class="card-poster" loading="lazy" data-fallback="' + esc((s.title || '?').slice(0, 1)) + '" src="' + esc(poster) + '" alt="">' : '<div class="card-poster card-poster-empty">' + esc((s.title || '?').slice(0, 1)) + '</div>') +
      '<span class="card-badge">' + esc(CATS[s.category] || '片源') + '</span>' +
      '</div>' +
      '<div class="card-title">' + esc(s.title) + '</div>' +
      '<div class="card-sub">' + esc(shortHost(s.url)) + '</div>' +
      '</button>';
  }
  function localSectionHtml(local) {
    if (!local.length) {
      return '<div class="section"><div class="section-head"><h2>我的片源</h2></div>' +
        '<div class="promo-card"><div><div class="promo-title">还没有自己的片源</div>' +
        '<div class="promo-sub">添加你拥有合法播放权的 mp4 / m3u8 链接，即可在 App 内播放</div></div>' +
        '<button class="btn small primary" data-action="add-source">＋ 添加</button></div></div>';
    }
    return '<div class="section"><div class="section-head"><h2>我的片源</h2><span>' + state.sources.length + ' 个</span></div>' +
      '<div class="hscroll">' + local.map(sourceCardHtml).join('') + '</div></div>';
  }
  function renderHomeSections(data) {
    var view = $('#view');
    var local = state.sources.slice(0, 12);
    view.innerHTML = welcomeHtml() +
      localSectionHtml(local) +
      sectionHtml('剧集热播', data.tv, '暂无剧集数据', data.errTV) +
      sectionHtml('动漫热门', data.anime, '暂无动漫数据', data.errAnime) +
      '<div class="home-foot">元数据：TVMaze · AniList<br>本应用不提供任何影视资源</div>';
  }
  function renderHome(force) {
    var view = $('#view');
    if (state.homeData && !force) { renderHomeSections(state.homeData); return; }
    if (state.homeLoading) return;
    state.homeLoading = true;
    view.innerHTML = homeSkeleton();
    Promise.allSettled([loadTVMazeTop(), loadAniListTrending()]).then(function (results) {
      var data = {
        tv: results[0].status === 'fulfilled' ? results[0].value : [],
        anime: results[1].status === 'fulfilled' ? results[1].value : [],
        errTV: results[0].status === 'rejected' ? errMsg(results[0].reason) : '',
        errAnime: results[1].status === 'rejected' ? errMsg(results[1].reason) : ''
      };
      state.homeData = data;
      state.homeLoading = false;
      if (state.tab === 'home') renderHomeSections(data);
    }).catch(function (err) {
      state.homeLoading = false;
      if (state.tab === 'home') {
        view.innerHTML = '<div class="empty"><div class="empty-icon">📡</div><p>' + esc(errMsg(err)) + '</p>' +
          '<button class="btn primary" data-action="home-refresh">重试</button></div>';
      }
    });
  }

  /* ---------- free legal media directory ---------- */
  function renderFreeLibrary(category) {
    if (category) state.freeCategory = category;
    var selected = state.freeCategory || 'all';
    var items = FREE_RESOURCES.filter(function (item) {
      return selected === 'all' || item.category === selected;
    });
    var view = $('#view');
    view.innerHTML = '<div class="free-head"><div class="free-kicker">OPEN & OFFICIAL MEDIA</div>' +
      '<h1>免费正版专区</h1>' +
      '<p>精选公开媒体库与官方观看入口。这里提供的是资源目录，不代表每个页面都能直接在本 APP 播放。</p></div>' +
      '<div class="free-notice"><strong>播放与授权说明</strong><span>只有明确允许第三方播放或再利用的文件，才可添加为本地片源。平台网页入口请在原平台观看；禁止绕过会员、DRM 或访问限制。</span></div>' +
      '<div class="chips free-chips">' + FREE_CATEGORIES.map(function (c) {
        return '<button class="chip' + (c.id === selected ? ' active' : '') + '" data-action="free-filter" data-category="' + c.id + '">' + c.name + '</button>';
      }).join('') + '</div>' +
      '<div class="free-list">' + items.map(function (item) {
        var label = FREE_CATEGORIES.find(function (c) { return c.id === item.category; });
        return '<article class="free-card">' +
          '<div class="free-card-top"><span class="free-category">' + esc(label ? label.name : '影视') + '</span><span class="free-type">' + esc(item.type) + '</span></div>' +
          '<h3>' + esc(item.title) + '</h3><div class="free-source">' + esc(item.source) + '</div>' +
          '<p>' + esc(item.desc) + '</p>' +
          '<button class="btn small primary" data-action="open-external" data-url="' + esc(item.url) + '">打开官方资源 ↗</button>' +
          '</article>';
      }).join('') + '</div>' +
      '<div class="free-foot">元数据目录不等于视频播放授权。授权信息以每个作品或文件的原始页面为准。</div>';
  }

  /* ---------- detail / overlay ---------- */
  function pushOverlay(entry) {
    $('#overlay-root').appendChild(entry.el);
    state.overlays.push(entry);
  }
  function closeTopOverlay() {
    var entry = state.overlays.pop();
    if (!entry) return;
    if (entry.type === 'player') stopVideoIn(entry.el);
    entry.el.remove();
    if (entry.onClose) { try { entry.onClose(); } catch (e) {} }
  }
  function stopVideoIn(el) {
    var v = el.querySelector('video');
    if (!v) return;
    try { v.pause(); } catch (e) {}
    if (v.__hls && v.__hls.destroy) { try { v.__hls.destroy(); } catch (e) {} v.__hls = null; }
    v.removeAttribute('src');
    try { v.load(); } catch (e) {}
  }
  function sourceRowHtml(s) {
    var poster = safeUrl(s.poster);
    var url = safeUrl(s.url);
    return '<div class="source-row">' +
      (poster ? '<img class="source-thumb" data-fallback="' + esc((s.title || '?').slice(0, 1)) + '" src="' + esc(poster) + '" alt="">' : '<div class="source-thumb source-thumb-empty">' + esc((s.title || '?').slice(0, 1)) + '</div>') +
      '<div class="source-info">' +
      '<div class="source-title">' + esc(s.title) + '</div>' +
      '<div class="source-sub">' + esc(CATS[s.category] || '片源') + ' · ' + esc(shortHost(url)) + '</div>' +
      '</div>' +
      '<div class="source-actions">' +
      '<button class="icon-btn accent" data-action="play-source" data-id="' + esc(s.id) + '" title="播放">▶</button>' +
      '<button class="icon-btn" data-action="delete-source" data-id="' + esc(s.id) + '" title="删除">✕</button>' +
      '</div></div>';
  }
  function openDetail(key) {
    var item = state.media.get(key);
    if (!item) { toast('内容失效，请重新打开'); return; }
    var overlay = document.createElement('div');
    overlay.className = 'overlay detail';
    var entry = { el: overlay, type: 'detail', key: key };
    fillDetail(overlay, item);
    pushOverlay(entry);
  }
  function fillDetail(el, item) {
    var linked = sourcesForMedia(item.key);
    var poster = safeUrl(item.poster);
    var banner = safeUrl(item.banner || item.poster);
    var official = safeUrl(item.official);
    var metaBits = [item.year, item.status, item.rating ? ('评分 ' + item.rating) : '', item.episodes ? (item.episodes + ' 集') : ''].filter(Boolean);
    el.innerHTML = '<div class="overlay-top">' +
      '<button class="icon-btn" data-action="close-overlay">←</button>' +
      '<div class="overlay-title">' + esc(item.title) + '</div>' +
      '</div>' +
      '<div class="detail-scroll">' +
      (banner ? '<div class="detail-hero"><img class="detail-hero-img" src="' + esc(banner) + '" alt=""></div>' : '<div class="detail-hero detail-hero-empty"></div>') +
      '<div class="detail-head">' +
      (poster ? '<img class="detail-poster" data-fallback="' + esc((item.title || '?').slice(0, 1)) + '" src="' + esc(poster) + '" alt="">' : '<div class="detail-poster detail-poster-empty">' + esc((item.title || '?').slice(0, 1)) + '</div>') +
      '<div class="detail-info"><h2>' + esc(item.title) + '</h2>' +
      '<div class="detail-meta">' + esc(metaBits.join(' · ')) + '</div>' +
      '<div class="tags">' + (item.genres || []).slice(0, 4).map(function (g) { return '<span class="tag">' + esc(g) + '</span>'; }).join('') +
      '<span class="tag tag-accent">' + esc(item.badge) + '</span></div>' +
      '</div></div>' +
      '<div class="detail-actions">' +
      '<button class="btn ghost" data-action="toggle-favorite" data-key="' + esc(item.key) + '">' + (isFavorite(item.key) ? '★ 已收藏' : '☆ 收藏') + '</button>' +
      (linked.length
        ? '<button class="btn primary" data-action="play-source" data-id="' + esc(linked[0].id) + '">▶ 播放我的片源</button>'
        : '<button class="btn primary" data-action="add-source-for" data-key="' + esc(item.key) + '">＋ 添加我的片源</button>') +
      (official ? '<button class="btn ghost" data-action="open-external" data-url="' + esc(official) + '">官方页面</button>' : '') +
      '</div>' +
      (linked.length ? '<div class="detail-section"><h3>我的片源（' + linked.length + '）</h3>' +
        linked.map(sourceRowHtml).join('') +
        '<button class="btn ghost small block" data-action="add-source-for" data-key="' + esc(item.key) + '">＋ 再添加一个片源</button>' +
        '</div>' : '') +
      (item.overview ? '<div class="detail-section"><h3>简介</h3><div class="detail-desc">' + esc(item.overview) + '</div></div>' : '') +
      '</div>';
  }
  function refreshOpenDetails() {
    state.overlays.forEach(function (o) {
      if (o.type !== 'detail') return;
      var item = state.media.get(o.key);
      if (!item) return;
      var scroller = o.el.querySelector('.detail-scroll');
      var top = scroller ? scroller.scrollTop : 0;
      fillDetail(o.el, item);
      var scroller2 = o.el.querySelector('.detail-scroll');
      if (scroller2) scroller2.scrollTop = top;
    });
  }

  /* ---------- modal ---------- */
  function openModal(html) {
    var backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = '<div class="modal">' + html + '</div>';
    $('#modal-root').appendChild(backdrop);
    state.modalStack.push({ el: backdrop });
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeModal();
    });
    return backdrop;
  }
  function closeModal() {
    var m = state.modalStack.pop();
    if (!m) return;
    m.el.remove();
  }
  function openAddSource(opts) {
    opts = opts || {};
    var pre = opts.prefill || {};
    var categories = Object.keys(CATS);
    var currentCat = CATS[pre.category] ? pre.category : 'movie';
    var modal = openModal(
      '<h3>' + esc(opts.title || '添加片源') + '</h3>' +
      '<form id="source-form">' +
      '<div class="field-label">标题 *</div>' +
      '<input class="field" name="title" required maxlength="80" placeholder="例如：我的旅行纪录片" value="' + esc(pre.title || '') + '">' +
      '<div class="field-label">分类</div>' +
      '<select class="field" name="category">' +
      categories.map(function (k) {
        return '<option value="' + k + '"' + (k === currentCat ? ' selected' : '') + '>' + CATS[k] + '</option>';
      }).join('') +
      '</select>' +
      '<div class="field-label">视频地址 *（mp4 / m3u8）</div>' +
      '<input class="field" name="url" required inputmode="url" autocomplete="off" placeholder="https://example.com/video.mp4" value="' + esc(pre.url || '') + '">' +
      '<div class="field-label">封面地址（可选）</div>' +
      '<input class="field" name="poster" inputmode="url" autocomplete="off" placeholder="https://example.com/poster.jpg" value="' + esc(pre.poster || '') + '">' +
      '<div class="field-label">简介（可选）</div>' +
      '<textarea class="field" name="desc" placeholder="写点简介...">' + esc(pre.desc || '') + '</textarea>' +
      '<input type="hidden" name="mediaKey" value="' + esc(pre.mediaKey || '') + '">' +
      '<div class="hint">请只添加你有权播放的片源；本应用不提供任何影视资源。</div>' +
      '<div class="form-row">' +
      '<button type="button" class="btn ghost" data-action="close-modal">取消</button>' +
      '<button type="submit" class="btn primary">保存</button>' +
      '</div></form>'
    );
    var form = modal.querySelector('#source-form');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      var title = String(fd.get('title') || '').trim();
      var url = safeUrl(fd.get('url'));
      if (!title) { toast('请填写标题'); return; }
      if (!url) { toast('请填写有效的 http/https 视频地址'); return; }
      var cat = String(fd.get('category') || 'movie');
      if (!CATS[cat]) cat = 'movie';
      var src = {
        id: uid('s'),
        title: title.slice(0, 120),
        category: cat,
        url: url,
        poster: safeUrl(fd.get('poster')) || '',
        desc: String(fd.get('desc') || '').trim().slice(0, 1000),
        mediaKey: String(fd.get('mediaKey') || '').trim() || null,
        createdAt: Date.now()
      };
      state.sources.unshift(src);
      saveSources();
      closeModal();
      toast('片源已添加');
      renderCurrentTab();
      refreshOpenDetails();
    });
  }

  /* ---------- search ---------- */
  var SEARCH_CHIPS = ['三体', '黑镜', '进击的巨人', '海贼王', '绝命毒师'];
  function renderSearch() {
    var view = $('#view');
    var st = state.searchState;
    var q = st && st.q ? st.q : state.searchQuery;
    view.innerHTML = '<div class="search-head"><h1>搜索</h1>' +
      '<p>剧集来自 TVMaze，动漫来自 AniList，同时搜索我的片源</p></div>' +
      '<form class="search-bar" id="search-form">' +
      '<input id="search-input" class="search-input" type="search" name="q" placeholder="搜索剧名、动漫、我的片源..." autocomplete="off" value="' + esc(q || '') + '">' +
      '<button class="search-btn" type="submit">搜索</button></form>' +
      '<div id="search-results"></div>';
    renderSearchResults();
  }
  function resultRowHtml(item) {
    var poster = safeUrl(item.poster);
    var meta = [item.year, item.rating ? ('★ ' + item.rating) : '', (item.genres || []).slice(0, 2).join(' / ')].filter(Boolean).join(' · ');
    return '<button class="result-row" data-action="open-media" data-key="' + esc(item.key) + '">' +
      (poster ? '<img class="result-thumb" loading="lazy" data-fallback="' + esc((item.title || '?').slice(0, 1)) + '" src="' + esc(poster) + '" alt="">' : '<div class="result-thumb result-thumb-empty">' + esc((item.title || '?').slice(0, 1)) + '</div>') +
      '<div class="result-info"><div class="result-title">' + esc(item.title) + '</div>' +
      '<div class="result-meta">' + esc(item.badge) + (meta ? ' · ' + esc(meta) : '') + '</div>' +
      '<div class="result-desc">' + esc((item.overview || '').slice(0, 70)) + '</div></div></button>';
  }
  function renderSearchResults() {
    var box = $('#search-results');
    if (!box) return;
    var st = state.searchState;
    if (!st || !st.q) {
      box.innerHTML = '<div class="chips-wrap"><div class="chips-title">试试搜索</div><div class="chips">' +
        SEARCH_CHIPS.map(function (c) { return '<button class="chip" data-action="search-chip" data-q="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') +
        '</div></div>';
      return;
    }
    var html = '';
    if (st.loading) html += '<div class="search-loading"><div class="spinner"></div>正在搜索“' + esc(st.q) + '”...</div>';
    if (st.local && st.local.length) {
      html += '<div class="result-section"><h3>我的片源 <span>' + st.local.length + '</span></h3>' + st.local.map(sourceRowHtml).join('') + '</div>';
    }
    if (st.tv && st.tv.length) {
      html += '<div class="result-section"><h3>剧集 <span>' + st.tv.length + '</span></h3>' + st.tv.map(resultRowHtml).join('') + '</div>';
    }
    if (st.anime && st.anime.length) {
      html += '<div class="result-section"><h3>动漫 <span>' + st.anime.length + '</span></h3>' + st.anime.map(resultRowHtml).join('') + '</div>';
    }
    if (st.errors && st.errors.length) {
      html += '<div class="search-err">' + st.errors.map(function (e) { return '<div>' + esc(e) + '</div>'; }).join('') +
        ' <button class="link-btn" data-action="search-retry">重试</button></div>';
    }
    if (!st.loading && !(st.local && st.local.length) && !(st.tv && st.tv.length) && !(st.anime && st.anime.length)) {
      html += '<div class="empty"><div class="empty-icon">🔍</div><p>没有找到“' + esc(st.q) + '”相关结果</p><p>可以换个关键词，或直接添加自己的片源</p></div>';
    }
    box.innerHTML = html;
  }
  function runSearch(q) {
    q = String(q || '').trim();
    if (!q) { toast('请输入关键词'); return; }
    state.searchQuery = q;
    var seq = ++state.searchSeq;
    var ql = q.toLowerCase();
    var local = state.sources.filter(function (s) {
      return (s.title || '').toLowerCase().indexOf(ql) >= 0 || (s.desc || '').toLowerCase().indexOf(ql) >= 0;
    });
    state.searchState = { q: q, loading: true, local: local, tv: [], anime: [], errors: [] };
    var input = $('#search-input');
    if (input) input.value = q;
    renderSearchResults();
    Promise.allSettled([searchTVMaze(q), searchAniList(q)]).then(function (results) {
      if (seq !== state.searchSeq) return;
      var errors = [];
      var tv = [];
      var anime = [];
      if (results[0].status === 'fulfilled') tv = results[0].value;
      else errors.push('剧集搜索失败：' + errMsg(results[0].reason));
      if (results[1].status === 'fulfilled') anime = results[1].value;
      else errors.push('动漫搜索失败：' + errMsg(results[1].reason));
      state.searchState = { q: q, loading: false, local: local, tv: tv, anime: anime, errors: errors };
      if (state.tab === 'search') renderSearchResults();
    });
  }

  /* ---------- shorts ---------- */
  function renderShorts() {
    teardownShorts();
    pauseAllVideos();
    var view = $('#view');
    var shorts = state.sources.filter(function (s) { return s.category === 'short'; });
    if (!shorts.length) {
      view.innerHTML = '<div class="empty shorts-empty"><div class="empty-icon">🎬</div>' +
        '<h3>还没有短剧片源</h3>' +
        '<p>添加你拥有合法播放权的短剧视频链接，<br>这里会以全屏上下滑动的方式连续播放。</p>' +
        '<button class="btn primary" data-action="add-short-source">＋ 添加短剧</button></div>';
      return;
    }
    view.innerHTML = '<div class="shorts-wrap" id="shorts-wrap">' + shorts.map(function (s) {
      var poster = safeUrl(s.poster);
      var url = safeUrl(s.url);
      return '<section class="short-slide" data-id="' + esc(s.id) + '">' +
        '<video class="short-video" playsinline loop muted preload="metadata"' +
        (poster ? ' poster="' + esc(poster) + '"' : '') +
        ' data-src="' + esc(url) + '"></video>' +
        '<div class="short-shade"></div>' +
        '<button class="short-play-hint" data-action="short-play">▶ 点击播放</button>' +
        '<div class="short-meta"><div class="short-title">' + esc(s.title) + '</div>' +
        (s.desc ? '<div class="short-desc">' + esc(s.desc) + '</div>' : '') + '</div>' +
        '<div class="short-side">' +
        '<button class="round-btn" data-action="short-mute" title="静音/取消静音">🔇</button>' +
        '<button class="round-btn" data-action="short-open" data-id="' + esc(s.id) + '" title="独立播放器">⛶</button>' +
        '<button class="round-btn" data-action="short-delete" data-id="' + esc(s.id) + '" title="删除">✕</button>' +
        '</div></section>';
    }).join('') + '</div>';
    setupShorts();
  }
  function setupShorts() {
    var wrap = $('#shorts-wrap');
    if (!wrap) return;
    var slides = $$('.short-slide', wrap);
    var videos = slides.map(function (sl) { return sl.querySelector('video'); });
    var current = -1;
    function activate(index, force) {
      if (index === current && !force) return;
      current = index;
      state.shortsActivate = function () { if (current >= 0) activate(current, true); };
    videos.forEach(function (v, i) {
        if (!v) return;
        if (i === index) {
          if (!v.dataset.loaded && v.dataset.src) {
            v.src = v.dataset.src;
            v.dataset.loaded = '1';
          }
          v.muted = true;
          var btns = slides[i].querySelectorAll('[data-action="short-mute"]');
          if (btns.length) btns[0].textContent = '🔇';
          var p = v.play();
          if (p && p.catch) p.catch(function () {});
          setTimeout(function () {
            if (current !== i) return;
            var hint = slides[i].querySelector('.short-play-hint');
            if (hint && v.paused) hint.classList.add('show');
          }, 900);
        } else {
          try { v.pause(); } catch (e) {}
        }
      });
    }
    videos.forEach(function (v, i) {
      if (!v) return;
      v.addEventListener('playing', function () {
        var hint = slides[i].querySelector('.short-play-hint');
        if (hint) { hint.textContent = '▶ 点击播放'; hint.classList.remove('show'); }
      });
      v.addEventListener('error', function () {
        var hint = slides[i].querySelector('.short-play-hint');
        if (hint) { hint.textContent = '播放失败，点击重试'; hint.classList.add('show'); }
      });
      v.addEventListener('click', function () {
        if (v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else v.pause();
      });
    });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            var idx = slides.indexOf(entry.target);
            if (idx >= 0) activate(idx);
          }
        });
      }, { root: wrap, threshold: [0, 0.55, 1] });
      slides.forEach(function (s) { io.observe(s); });
      state.shortsIO = io;
    } else {
      activate(0);
    }
  }

  /* ---------- player ---------- */
  function openPlayer(source) {
    if (!source) return;
    var url = safeUrl(source.url);
    if (!url) { toast('片源地址无效'); return; }
    pauseAllVideos();
    var el = document.createElement('div');
    el.className = 'overlay player';
    el.innerHTML = '<div class="overlay-top">' +
      '<button class="icon-btn" data-action="close-overlay">✕</button>' +
      '<div class="overlay-title">' + esc(source.title) + '</div>' +
      '<button class="icon-btn" data-action="player-external" data-url="' + esc(url) + '" title="用浏览器打开">↗</button>' +
      '</div>' +
      '<div class="player-stage">' +
      '<video id="player-video" playsinline controls preload="metadata"></video>' +
      '<div class="player-msg" id="player-msg"></div>' +
      '</div>' +
      '<div class="player-foot"><span>' + esc(CATS[source.category] || '片源') + ' · ' + esc(shortHost(url)) + '</span><span>mp4 / m3u8</span></div>';
    var entry = { el: el, type: 'player', sourceId: source.id };
    pushOverlay(entry);
    addHistory(source);
    var playerVideo = el.querySelector('#player-video');
    var savedProgress = state.history.find(function (h) { return h.sourceId === source.id; });
    playerVideo.addEventListener('loadedmetadata', function () {
      var resumeAt = savedProgress ? Number(savedProgress.currentTime) : 0;
      var duration = playerVideo.duration;
      if (resumeAt > 10 && isFinite(duration) && resumeAt < duration - 10) {
        try { playerVideo.currentTime = resumeAt; toast('已从上次进度继续播放'); } catch (e) {}
      }
    });
    playerVideo.addEventListener('timeupdate', function () { savePlaybackProgress(source.id, playerVideo, false); });
    playerVideo.addEventListener('pause', function () { savePlaybackProgress(source.id, playerVideo, true); });
    playerVideo.addEventListener('ended', function () {
      var entry = state.history.find(function (h) { return h.sourceId === source.id; });
      if (entry) { entry.currentTime = 0; saveHistory(); }
    });
    attachStream(playerVideo, url, el.querySelector('#player-msg'));
  }
  function attachStream(video, url, msgEl) {
    if (!video) return;
    function showMsg(text) {
      if (!msgEl) return;
      msgEl.textContent = text;
      msgEl.classList.add('show');
    }
    function hideMsg() { if (msgEl) msgEl.classList.remove('show'); }
    var isHls = /\.m3u8(\?|#|$)/i.test(url) || /m3u8/i.test(url);
    if (isHls && window.Hls && window.Hls.isSupported && window.Hls.isSupported()) {
      var hls = new window.Hls({ enableWorker: true, lowLatencyMode: false });
      video.__hls = hls;
      hls.on(window.Hls.Events.ERROR, function (evt, data) {
        if (data && data.fatal) {
          showMsg('播放失败：' + (data.details || 'HLS 错误') + '。请检查链接和网络后重试。');
          try { hls.destroy(); } catch (e) {}
          video.__hls = null;
        }
      });
      hls.on(window.Hls.Events.MANIFEST_PARSED, function () {
        hideMsg();
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
      });
      hls.loadSource(url);
      hls.attachMedia(video);
    } else {
      video.src = url;
      video.addEventListener('error', function () {
        showMsg('播放失败，请检查片源地址、格式或网络');
      }, { once: true });
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    }
    video.addEventListener('playing', hideMsg);
    video.addEventListener('loadeddata', hideMsg);
  }

  /* ---------- mine / data ---------- */
  function renderMine() {
    var view = $('#view');
    var recent = state.history.map(function (h) {
      return { h: h, s: findSource(h.sourceId) };
    }).filter(function (x) { return !!x.s; }).slice(0, 5);
    var sourceList = state.sources.length
      ? state.sources.map(sourceRowHtml).join('')
      : '<div class="panel-note">还没有片源。点右上角“＋”，填入你拥有合法播放权的 mp4 / m3u8 链接。</div>';
    var favoriteList = state.favorites.length
      ? '<div class="hscroll">' + state.favorites.map(cardHtml).join('') + '</div>'
      : '<div class="panel-note">还没有收藏内容。打开影视详情页，点击“收藏”即可保存。</div>';
    view.innerHTML = '<div class="mine-head"><div class="mine-title">我的</div>' +
      '<div class="mine-sub">片源和播放记录都只保存在本机</div></div>' +
      '<div class="panel"><div class="panel-head"><h3>我的片源</h3>' +
      '<button class="btn small primary" data-action="add-source">＋ 添加</button></div>' + sourceList + '</div>' +
      '<div class="panel"><div class="panel-head"><h3>我的收藏 <span>' + state.favorites.length + ' 部</span></h3></div>' + favoriteList + '</div>' +
      (recent.length
        ? '<div class="panel"><div class="panel-head"><h3>最近播放</h3></div>' +
          recent.map(function (x) {
            var progress = Number(x.h.currentTime) > 0 && Number(x.h.duration) > 0
              ? Math.min(99, Math.floor(Number(x.h.currentTime) / Number(x.h.duration) * 100))
              : 0;
            return '<button class="recent-row" data-action="play-source" data-id="' + esc(x.s.id) + '">' +
              '<span class="recent-title">' + esc(x.s.title) +
              (progress ? '<small class="recent-progress">已观看 ' + progress + '% · 点击继续</small>' : '') +
              '</span>' +
              '<span class="recent-time">' + esc(fmtTime(x.h.time)) + '</span></button>';
          }).join('') + '</div>'
        : '') +
      '<div class="panel"><div class="panel-head"><h3>数据</h3></div>' +
      '<div class="panel-note">片源、历史记录保存在本机 WebView 存储中，卸载 App 会一并清除。换手机前建议先导出。</div>' +
      '<div class="mine-actions">' +
      '<button class="btn ghost small" data-action="export-data">导出数据</button>' +
      '<button class="btn ghost small" data-action="import-data">导入数据</button>' +
      '<button class="btn danger small" data-action="clear-data">清除全部数据</button>' +
      '</div></div>' +
      '<div class="panel"><div class="panel-head"><h3>关于</h3></div>' +
      '<div class="panel-note">sstlnan 是一个个人影视 / 短剧播放器壳。<br>' +
      '影视元数据来自 TVMaze 与 AniList 的公开接口；本应用不提供、不存储任何影视资源。<br>' +
      '所有片源由你自行添加，请确保拥有合法播放权。<br>' +
      '<button class="link-btn" data-action="open-external" data-url="https://www.tvmaze.com/">TVMaze</button> · ' +
      '<button class="link-btn" data-action="open-external" data-url="https://anilist.co/">AniList</button>' +
      '</div></div>' +
      '<div class="mine-foot">v1.0.0 · 本地调试版</div>';
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function openExportModal() {
    var json = JSON.stringify({
      version: 1,
      exportedAt: new Date().toISOString(),
      sources: state.sources,
      history: state.history,
      favorites: state.favorites
    }, null, 2);
    var modal = openModal(
      '<h3>导出数据</h3>' +
      '<div class="field-label">复制下面的 JSON 保存好，换机时可用“导入数据”恢复</div>' +
      '<textarea class="field" id="export-text" readonly style="min-height:180px">' + esc(json) + '</textarea>' +
      '<div class="form-row">' +
      '<button class="btn ghost" data-action="close-modal">关闭</button>' +
      '<button class="btn primary" data-action="copy-export">复制</button>' +
      '</div>'
    );
    var ta = modal.querySelector('#export-text');
    if (ta) ta.addEventListener('focus', function () { this.select(); });
  }
  function openImportModal() {
    openModal(
      '<h3>导入数据</h3>' +
      '<div class="field-label">粘贴导出的 JSON（会与现有片源合并，重复内容会跳过）</div>' +
      '<textarea class="field" id="import-text" placeholder=\'{"version":1,"sources":[...]}\'></textarea>' +
      '<div class="form-row">' +
      '<button class="btn ghost" data-action="close-modal">取消</button>' +
      '<button class="btn primary" data-action="do-import">导入</button>' +
      '</div>'
    );
  }
  function doImport() {
    var m = state.modalStack[state.modalStack.length - 1];
    if (!m) return;
    var ta = m.el.querySelector('#import-text');
    var raw = ta ? ta.value.trim() : '';
    var data;
    try { data = JSON.parse(raw); } catch (e) { toast('JSON 格式不正确'); return; }
    var list = Array.isArray(data) ? data : (data && Array.isArray(data.sources) ? data.sources : null);
    if (!list) { toast('没有找到 sources 列表'); return; }
    var added = 0;
    var skipped = 0;
    var ids = {};
    state.sources.forEach(function (s) { ids[s.id] = true; });
    list.forEach(function (x) {
      if (!x || typeof x !== 'object') { skipped++; return; }
      var url = safeUrl(x.url);
      var title = String(x.title || '').trim();
      if (!url || !title) { skipped++; return; }
      var id = String(x.id || uid('s'));
      if (ids[id]) { id = uid('s'); }
      ids[id] = true;
      var cat = String(x.category || 'movie');
      if (!CATS[cat]) cat = 'movie';
      state.sources.push({
        id: id,
        title: title.slice(0, 120),
        category: cat,
        url: url,
        poster: safeUrl(x.poster) || '',
        desc: String(x.desc || '').slice(0, 1000),
        mediaKey: x.mediaKey ? String(x.mediaKey) : null,
        createdAt: Number(x.createdAt) || Date.now()
      });
      added++;
    });
    if (data && !Array.isArray(data) && Array.isArray(data.favorites)) {
      var favMap = {};
      state.favorites.forEach(function (x) { favMap[x.key] = x; });
      data.favorites.forEach(function (x) {
        if (x && x.key && x.title && !favMap[x.key]) { state.favorites.push(x); favMap[x.key] = x; state.media.set(x.key, x); }
      });
      try { localStorage.setItem(LS.favorites, JSON.stringify(state.favorites)); } catch (e) {}
    }
    saveSources();
    closeModal();
    toast('导入完成：新增 ' + added + (skipped ? '，跳过 ' + skipped : '') + (data && data.favorites ? '，收藏已合并' : ''));
    renderCurrentTab();
    refreshOpenDetails();
  }
  function clearAllData() {
    if (!window.confirm('确定清除全部片源和播放记录？\n此操作不可恢复。')) return;
    state.sources = [];
    state.history = [];
    state.favorites = [];
    state.homeData = null;
    state.searchState = null;
    state.searchQuery = '';
    saveSources();
    saveHistory();
    try { localStorage.setItem(LS.favorites, '[]'); } catch (e) {}
    closeModal();
    toast('已清除全部数据');
    renderCurrentTab();
    refreshOpenDetails();
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var tabBtn = e.target.closest ? e.target.closest('#tabbar .tab') : null;
    if (tabBtn) { switchTab(tabBtn.dataset.tab); return; }
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.dataset.action;
    switch (action) {
      case 'free-filter':
        renderFreeLibrary(el.dataset.category || 'all');
        break;
      case 'home-refresh':
        state.homeData = null;
        renderHome(true);
        break;
      case 'open-media':
        openDetail(el.dataset.key);
        break;
      case 'play-source': {
        var s = findSource(el.dataset.id);
        if (s) openPlayer(s);
        break;
      }
      case 'delete-source':
        deleteSource(el.dataset.id);
        break;
      case 'toggle-favorite': {
        var favoriteItem = state.media.get(el.dataset.key);
        if (favoriteItem) toggleFavorite(favoriteItem);
        break;
      }
      case 'add-source':
        openAddSource({});
        break;
      case 'add-short-source':
        openAddSource({ title: '添加短剧片源', prefill: { category: 'short' } });
        break;
      case 'add-source-for': {
        var item = state.media.get(el.dataset.key);
        if (!item) { toast('内容失效'); break; }
        var cat = item.kind === 'tv' ? 'tv' : (item.kind === 'anime' ? 'anime' : 'movie');
        openAddSource({
          title: '添加片源',
          prefill: {
            title: item.title,
            category: cat,
            poster: item.poster || '',
            desc: (item.overview || '').slice(0, 200),
            mediaKey: item.key
          }
        });
        break;
      }
      case 'close-overlay':
        closeTopOverlay();
        break;
      case 'close-modal':
        closeModal();
        break;
      case 'open-external': {
        var u = safeUrl(el.dataset.url);
        if (u) window.open(u, '_blank');
        break;
      }
      case 'export-data':
        openExportModal();
        break;
      case 'import-data':
        openImportModal();
        break;
      case 'copy-export': {
        var m = state.modalStack[state.modalStack.length - 1];
        var tex = m ? m.el.querySelector('#export-text') : null;
        if (tex) {
          copyText(tex.value).then(function (ok) {
            toast(ok ? '已复制到剪贴板' : '复制失败，请手动全选复制');
          });
        }
        break;
      }
      case 'do-import':
        doImport();
        break;
      case 'clear-data':
        clearAllData();
        break;
      case 'search-retry':
        if (state.searchState && state.searchState.q) runSearch(state.searchState.q);
        break;
      case 'search-chip': {
        var q = el.dataset.q || '';
        var input = $('#search-input');
        if (input) input.value = q;
        runSearch(q);
        break;
      }
      case 'short-play': {
        var sl = el.closest ? el.closest('.short-slide') : null;
        var vv = sl ? sl.querySelector('video') : null;
        if (vv) {
          if (vv.error) { vv.load(); }
          if (!vv.dataset.loaded && vv.dataset.src) { vv.src = vv.dataset.src; vv.dataset.loaded = '1'; }
          vv.muted = true;
          var pp = vv.play();
          if (pp && pp.then) pp.then(function () { el.textContent = '▶ 点击播放'; el.classList.remove('show'); }).catch(function () {
            el.textContent = '无法自动播放，请检查片源';
            el.classList.add('show');
          });
        }
        break;
      }
      case 'short-mute': {
        var slide = el.closest ? el.closest('.short-slide') : null;
        var v = slide ? slide.querySelector('video') : null;
        if (v) {
          v.muted = !v.muted;
          el.textContent = v.muted ? '🔇' : '🔊';
        }
        break;
      }
      case 'short-open': {
        var s2 = findSource(el.dataset.id);
        if (s2) openPlayer(s2);
        break;
      }
      case 'short-delete':
        deleteSource(el.dataset.id);
        break;
      case 'player-external': {
        var u2 = safeUrl(el.dataset.url);
        if (u2) window.open(u2, '_blank');
        break;
      }
      default:
        break;
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      pauseAllVideos();
      return;
    }
    if (state.tab === 'shorts' && state.shortsActivate) state.shortsActivate();
  });

  document.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'search-form') {
      e.preventDefault();
      var input = e.target.querySelector('input[name="q"]');
      runSearch(input ? input.value : '');
    }
  });

  window.__handleBack = function () {
    if (state.modalStack.length) { closeModal(); return true; }
    if (state.overlays.length) { closeTopOverlay(); return true; }
    if (state.tab !== 'home') {
      // leave shorts cleanly
      if (state.tab === 'shorts') teardownShorts();
      switchTab('home');
      return true;
    }
    return false;
  };

  document.addEventListener('error', function (e) {
    var img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    if (img.classList.contains('detail-hero-img')) {
      img.style.display = 'none';
      return;
    }
    var fb = img.getAttribute('data-fallback') || '?';
    var cls = img.className;
    var extra = '';
    if (cls.indexOf('card-poster') >= 0) extra = ' card-poster-empty';
    else if (cls.indexOf('detail-poster') >= 0) extra = ' detail-poster-empty';
    else if (cls.indexOf('result-thumb') >= 0) extra = ' result-thumb-empty';
    else if (cls.indexOf('source-thumb') >= 0) extra = ' source-thumb-empty';
    var d = document.createElement('div');
    d.className = cls + extra;
    d.textContent = fb;
    if (img.parentNode) img.parentNode.replaceChild(d, img);
  }, true);

  function init() {
    renderTopbar();
    switchTab('home');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
