// Myloon · 网易云音乐 2.0 | 仅处理已识别的 JSON 响应，不联网、不保存数据。
// 接口与卡片名称参考 Yu9191、Keywos、RuCu6 和可莉的网易云音乐规则。
(function () {
  function clean(body, url, opt) {
    if (typeof body !== "string" || !/^\s*\{/.test(body) || body.length > 3000000) return {};
    const path = url.split(/[?#]/)[0].replace(/^https?:\/\/(?:ipv4|interface\d?)\.music\.163\.com\/e?api\//i, "").replace(/\/$/, "");
    // 临时保护 JSON 中的长整数，避免 JavaScript 改写歌单、歌曲和用户 ID。
    const marker = "__myloon_long_id_";
    if (body.includes(marker)) return {};
    const safe = body.replace(/"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?/g,
      token => /^-?\d{16,}$/.test(token) ? '"' + marker + token + '"' : token);
    const result = JSON.parse(safe);
    if (result.code != null && result.code !== 200) return {};
    const data = result.data;
    const before = JSON.stringify(result);
    const removeAds = item => !(item && (item.isAd === true || item.isAd === 1 || item.typeTitle === "广告" || item.bizCode === "PAGE_RECOMMEND_AD"));
    if (path === "batch") {
      for (const key of ["/api/social/event/bff/ad/resources","/api/comment/feed/inserted/resources","/api/ad/get"]) {
        const row = result[key];
        if (!row || (row.code != null && row.code !== 200)) continue;
        if (row.data && typeof row.data === "object") row.data = Array.isArray(row.data) ? [] : {};
        if (row.ads) row.ads = Array.isArray(row.ads) ? [] : {};
        if (Array.isArray(row.trp?.rules)) row.trp.rules = [];
      }
    } else if (!data) return {};
    else if (path === "link/home/framework/tab" || path === "link/home/framework/top/tab") {
      const top = path.includes("/top/");
      const keys = {首页:"SY",我的:"WD",发现:"FX",漫游:"MY",笔记:"DT",关注:"GZ",搜索:"SOU"};
      for (const field of ["commonResourceList","tabs","tabList"]) {
        const tabs = data[field];
        if (!Array.isArray(tabs)) continue;
        const kept = tabs.filter(t => {
          const name = t?.title ?? t?.name;
          if (top) return !((name === "AI写歌" || name === "AI 写歌") && opt.AIXG === false || name === "活动" && opt.HDTAB === false);
          return !(["漫游","发现","笔记","关注","搜索"].includes(name) && opt[keys[name]] === true);
        });
        if (!kept.length) continue;
        data[field] = kept;
        if (!top) for (const t of kept) {
          if (!t) continue;
          const key = t.title != null ? "title" : "name";
          const rename = opt[keys[t[key]] + "_NAME"];
          if (typeof rename === "string" && !rename.includes(marker) && rename.trim()) t[key] = rename.trim();
        }
      }
    } else if (/^v\d\/resource\/comment\/floor\/get$/.test(path)) {
      if (Array.isArray(data.comments)) data.comments = data.comments.filter(removeAds);
    } else if (path === "link/position/show/resource") {
      if (data.crossPlatformResource?.positionCode === "MyPageBar") data.crossPlatformResource = {};
    } else if (/^(homepage\/block\/page|link\/page\/(discovery|rcmd)\/(resource\/show|block\/resource\/multi\/refresh))$/.test(path)) {
      const cards = {PAGE_RECOMMEND_GREETING:"PRGG", PAGE_RECOMMEND_DAILY_RECOMMEND:"PRDRD",
        PAGE_RECOMMEND_SPECIAL_CLOUD_VILLAGE_PLAYLIST:"PRSCVPT", PAGE_RECOMMEND_SHORTCUT:"PRST",
        HOMEPAGE_MUSIC_PARTNER:"HMPR", PAGE_RECOMMEND_RADAR:"PRRR", PAGE_RECOMMEND_RANK:"PRRK",
        PAGE_RECOMMEND_MY_SHEET:"PRMST", PAGE_RECOMMEND_COMBINATION:"PRCN"};
      const keep = code => opt[cards[code]] !== false && !(code === "PAGE_DISCOVERY_BANNER" && opt.hideBanner);
      const blocks = Array.isArray(data) ? data : data.blocks;
      if (!Array.isArray(blocks)) return {};
      const kept = blocks.filter(b => removeAds(b) && keep(b?.bizCode ?? b?.blockCode));
      for (const b of kept) {
        const info = (b?.block || b)?.extInfo;
        if (Array.isArray(info?.banners)) info.banners = info.banners.filter(removeAds);
      }
      if (Array.isArray(data)) result.data = kept;
      else {
        data.blocks = kept;
        const order = data.blockCodeOrderList;
        const list = typeof order === "string" ? JSON.parse(order) : order;
        if (Array.isArray(list)) {
          const filtered = list.filter(code => keep(code) && code !== "PAGE_RECOMMEND_AD");
          if (filtered.length !== list.length) data.blockCodeOrderList = typeof order === "string" ? JSON.stringify(filtered) : filtered;
        }
      }
    }
    const after = JSON.stringify(result);
    if (before === after) return {};
    return {body:after.replace(/"__myloon_long_id_(-?\d{16,})"/g, "$1")};
  }
  let output = {};
  try { output = clean($response.body, $request.url, typeof $argument === "object" && $argument || {}); }
  catch (_) { /* 不识别的结构直接放行 */ }
  $done(output);
})();
