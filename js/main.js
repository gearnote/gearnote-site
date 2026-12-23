document.addEventListener("DOMContentLoaded", () => {
  const pdCta = document.querySelector(".pd-cta");
  if (pdCta) {
    const h1 = document.querySelector(".pd-info h1");
    const productName = h1 ? h1.textContent.trim() : document.title;
    const shareText = `${productName} - GEARNOTE`;
    const shareLink = document.createElement("a");
    shareLink.href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(location.href)}`;
    shareLink.target = "_blank";
    shareLink.rel = "nofollow noopener";
    shareLink.className = "btn btn-ghost btn-share";
    shareLink.innerHTML = "𝕏でシェア";
    pdCta.appendChild(shareLink);

    const pdDeep = document.querySelector(".pd-deep");
    if (pdDeep) {
      const bottomWrap = document.createElement("div");
      bottomWrap.className = "pd-cta-bottom-wrap";
      bottomWrap.appendChild(pdCta.cloneNode(true));
      pdDeep.insertAdjacentElement("afterend", bottomWrap);
    }

    // 2026-12-06: sticky purchase bar (UX review: the 2nd button sat ~15,000px down). Shown only while the top buttons are
    // out of view and the bottom buttons are not yet in view. Clones the same links (Rakuten's <a> is cloned untouched).
    const amzBtn = pdCta.querySelector("a.btn-amazon");
    const rkWrap = pdCta.querySelector(".rk-wrap");
    if ((amzBtn || rkWrap) && "IntersectionObserver" in window) {
      const bar = document.createElement("div");
      bar.className = "pd-sticky-cta";
      bar.setAttribute("aria-label", "購入リンク");
      if (amzBtn) {
        const a = amzBtn.cloneNode(true);
        a.classList.add("btn-sm");
        a.textContent = "Amazonで最新価格を見る";
        bar.appendChild(a);
      }
      if (rkWrap) {
        const w = rkWrap.cloneNode(true);
        w.classList.add("rk-sticky");
        // 2026-12-07: the long "楽天市場で「商品名」を見る" label squeezed the Amazon button on phones. Short label in the bar only (href/attributes untouched).
        const rkA = w.querySelector("a");
        if (rkA && !rkA.querySelector("img")) rkA.textContent = "楽天市場で見る";
        bar.appendChild(w);
      }
      document.body.appendChild(bar);
      let topOut = false, bottomIn = false;
      const upd = () => bar.classList.toggle("show", topOut && !bottomIn);
      new IntersectionObserver((es) => { topOut = !es[0].isIntersecting && es[0].boundingClientRect.top < 0; upd(); }).observe(pdCta);
      const bottomWrapEl = document.querySelector(".pd-cta-bottom-wrap");
      if (bottomWrapEl) new IntersectionObserver((es) => { bottomIn = es[0].isIntersecting; upd(); }).observe(bottomWrapEl);
    }
  }

  document.querySelectorAll(".back-link").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      if (document.referrer && new URL(document.referrer).origin === location.origin) {
        history.back();
      } else {
        location.href = link.getAttribute("href");
      }
    });
  });

  const toggle = document.querySelector(".nav-toggle");
  const nav = document.querySelector(".main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      nav.classList.toggle("open");
    });
    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => nav.classList.remove("open"));
    });
  }

  // ダークモード固定：切替ボタンは取り除き、過去に保存されたライト設定も無効にする
  const themeToggle = document.getElementById("theme-toggle");
  if (themeToggle) themeToggle.remove();
  document.documentElement.setAttribute("data-theme", "dark");
  try {
    localStorage.removeItem("gearnote-theme");
  } catch (e) {}

  const rankingList = document.getElementById("ranking-list");
  const picksList = document.getElementById("picks-list");
  if ((rankingList || picksList) && typeof RANKING_POOL !== "undefined" && RANKING_POOL.length) {
    const getWeekNumber = (d) => {
      d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
      const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
      return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
    };

    const buildCtaHtml = (item) => {
      const detailHref = item.page || null;
      return detailHref
        ? `<a href="${detailHref}" class="btn btn-ghost btn-sm">くわしく見る</a>`
        : `<a href="${item.link}" class="btn btn-amazon btn-sm" target="_blank" rel="nofollow sponsored noopener">Amazonで最新価格を見る</a>`;
    };

    const poolSize = RANKING_POOL.length;

    // ---- Ranking: rotates weekly ----
    const weekIndex = getWeekNumber(new Date()) % poolSize;
    const rankingCount = Math.min(3, poolSize);
    const rankingItems = [];
    for (let i = 0; i < rankingCount; i++) {
      rankingItems.push(RANKING_POOL[(weekIndex + i) % poolSize]);
    }

    if (rankingList) {
      rankingList.innerHTML = "";
      rankingItems.forEach((item, i) => {
        const rank = i + 1;

        const card = document.createElement("div");
        card.className = "rank-card";
        card.setAttribute("data-reveal", "");

        const rankNumHtml = `<div class="rank-num">${rank}</div>`;

        const detailHref = item.page || null;
        const dOpen = detailHref ? `<a href="${detailHref}">` : "";
        const dClose = detailHref ? "</a>" : "";
        card.innerHTML =
          rankNumHtml +
          `<div class="thumb">${dOpen}<img src="${item.img}" alt="${item.name}" width="300" height="300" loading="lazy">${dClose}</div>` +
          `<div class="rank-body"><h3>${dOpen}${item.name}${dClose}</h3><p>${item.excerpt}</p></div>` +
          buildCtaHtml(item);

        rankingList.appendChild(card);
      });
    }

    // ---- Picks: rotates daily, and never shows what ranking is currently showing ----
    if (picksList) {
      picksList.innerHTML = "";
      const rankingSet = new Set(rankingItems);
      const picksPool = RANKING_POOL.filter((it) => !rankingSet.has(it));
      const picksPoolSize = picksPool.length || poolSize;
      const dayIndex = Math.floor(Date.now() / 86400000);
      const picksCount = Math.min(12, picksPoolSize);
      const picksStart = dayIndex % picksPoolSize;

      for (let i = 0; i < picksCount; i++) {
        const item = picksPool.length ? picksPool[(picksStart + i) % picksPoolSize] : RANKING_POOL[(picksStart + i) % poolSize];

        const card = document.createElement("div");
        card.className = "product-card";
        card.setAttribute("data-reveal", "");

        const detailHref = item.page || null;
        const dOpen = detailHref ? `<a href="${detailHref}">` : "";
        const dClose = detailHref ? "</a>" : "";
        card.innerHTML =
          `<div class="product-thumb">${dOpen}<img src="${item.img}" alt="${item.name}" loading="lazy">${dClose}</div>` +
          `<div class="product-body"><h3>${dOpen}${item.name}${dClose}</h3><p class="excerpt">${item.excerpt}</p><div class="product-meta cta-only">${buildCtaHtml(item)}</div></div>`;

        picksList.appendChild(card);
      }
    }

    // ---- New arrivals: rotates daily through the most recently added items ----
    const newArrivalsList = document.getElementById("new-arrivals-list");
    if (newArrivalsList) {
      newArrivalsList.innerHTML = "";
      const recentCount = Math.min(50, poolSize);
      const recentPool = RANKING_POOL.slice(poolSize - recentCount);
      const recentPoolSize = recentPool.length;
      const dayIndex = Math.floor(Date.now() / 86400000);
      const arrivalsCount = Math.min(10, recentPoolSize);
      const arrivalsStart = dayIndex % recentPoolSize;

      for (let i = 0; i < arrivalsCount; i++) {
        const item = recentPool[(arrivalsStart + i) % recentPoolSize];

        const card = document.createElement("div");
        card.className = "product-card";
        card.setAttribute("data-reveal", "");

        const detailHref = item.page || null;
        const dOpen = detailHref ? `<a href="${detailHref}">` : "";
        const dClose = detailHref ? "</a>" : "";
        card.innerHTML =
          `<div class="product-thumb">${dOpen}<img src="${item.img}" alt="${item.name}" loading="lazy">${dClose}</div>` +
          `<div class="product-body"><h3>${dOpen}${item.name}${dClose}</h3><p class="excerpt">${item.excerpt}</p><div class="product-meta cta-only">${buildCtaHtml(item)}</div></div>`;

        newArrivalsList.appendChild(card);
      }
    }
  }

  // ---------- Favorites ----------
  const FAV_KEY = "gearnote-favorites";

  const getFavorites = () => {
    try {
      return JSON.parse(localStorage.getItem(FAV_KEY)) || [];
    } catch (e) {
      return [];
    }
  };

  const saveFavorites = (list) => {
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(list));
    } catch (e) {
      /* localStorage unavailable (private mode etc.) — fail silently */
    }
  };

  const isFavorited = (link) => getFavorites().some((f) => f.link === link);

  const toggleFavorite = (product) => {
    const list = getFavorites();
    const idx = list.findIndex((f) => f.link === product.link);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(product);
    }
    saveFavorites(list);
    updateFavCount();
    return idx < 0;
  };

  const updateFavCount = () => {
    const badge = document.getElementById("nav-fav-count");
    if (!badge) return;
    const count = getFavorites().length;
    badge.textContent = count > 0 ? String(count) : "";
    badge.setAttribute("data-count", String(count));
  };

  const extractProductInfo = (el) => {
    const link = el.matches("a") ? el.href : el.querySelector("a.btn-amazon")?.href;
    const name = el.querySelector(".cat-product-name, h3")?.textContent.trim() || "";
    const imgEl = el.querySelector("img.cat-product-thumb, .product-thumb img, .thumb img");
    const img = imgEl ? imgEl.src : "";
    return { link, name, img };
  };

  const makeFavBtn = (product) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fav-btn";
    const setFavLabel = (on) => { btn.setAttribute("aria-label", on ? "お気に入りから外す" : "お気に入りに追加"); btn.setAttribute("aria-pressed", on ? "true" : "false"); };
    setFavLabel(false);
    btn.textContent = "♡";
    if (product.link && isFavorited(product.link)) {
      btn.classList.add("active");
      btn.textContent = "♥";
      setFavLabel(true);
    }
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!product.link) return;
      const nowFav = toggleFavorite(product);
      btn.classList.toggle("active", nowFav);
      btn.textContent = nowFav ? "♥" : "♡";
      setFavLabel(nowFav);
      const onFavPage = document.getElementById("favorites-list");
      if (onFavPage && !nowFav) {
        renderFavorites();
      }
    });
    return btn;
  };

  const injectFavButtons = (scope) => {
    scope.querySelectorAll(".rank-card, .product-card, .cat-product-item").forEach((card) => {
      if (card.querySelector(".fav-btn")) return;
      const product = extractProductInfo(card);
      if (!product.link) return;
      card.appendChild(makeFavBtn(product));
    });
  };

  injectFavButtons(document);
  updateFavCount();

  // 2026-12-06: the related-products block is static HTML now (tools/ensure_related_static.py); the runtime category fetch (loadRelated) was removed.

  const favoritesListEl = document.getElementById("favorites-list");
  function renderFavorites() {
    if (!favoritesListEl) return;
    const list = getFavorites();
    const emptyEl = document.getElementById("favorites-empty");
    favoritesListEl.innerHTML = "";
    if (!list.length) {
      favoritesListEl.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      return;
    }
    favoritesListEl.hidden = false;
    if (emptyEl) emptyEl.hidden = true;
    list.forEach((product) => {
      const a = document.createElement("a");
      a.href = product.link;
      a.className = "cat-product-item";
      a.target = "_blank";
      a.rel = "nofollow sponsored noopener";
      const thumbHtml = product.img
        ? `<img class="cat-product-thumb" src="${product.img}" alt="${product.name}" loading="lazy">`
        : `<div class="cat-product-thumb" style="background:linear-gradient(135deg,var(--brand-light),var(--brand));">♥</div>`;
      a.innerHTML =
        thumbHtml +
        `<div class="cat-product-info"><span class="cat-product-name">${product.name}</span></div>`;
      a.appendChild(makeFavBtn(product));
      favoritesListEl.appendChild(a);
    });
  }
  renderFavorites();

  // ---------- Product name search (all-products.html) ----------
  const allProductsGrid = document.getElementById("all-products-grid");
  if (allProductsGrid) {
    const items = Array.from(allProductsGrid.querySelectorAll(".cat-product-item"));
    const total = items.length;

    const searchBar = document.createElement("div");
    searchBar.className = "product-search";
    searchBar.innerHTML =
      `<input type="text" class="product-search-input" id="product-search-input" placeholder="商品名で検索（例：フライパン、水筒、イヤホン）" autocomplete="off">` +
      `<span class="product-search-count" id="product-search-count">全${total}件</span>`;
    allProductsGrid.parentElement.insertBefore(searchBar, allProductsGrid);

    const countEl = document.getElementById("product-search-count");
    const searchInput = document.getElementById("product-search-input");
    searchInput.addEventListener("input", () => {
      const q = searchInput.value.trim().toLowerCase();
      let visible = 0;
      items.forEach((item) => {
        const name = (item.querySelector(".cat-product-name")?.textContent || "").toLowerCase();
        const match = !q || name.includes(q);
        item.classList.toggle("is-filtered-out", !match);
        if (match) visible++;
      });
      countEl.textContent = q ? `${visible}件 / 全${total}件` : `全${total}件`;
    });
  }

  const revealTargets = document.querySelectorAll("[data-reveal]");
  if (revealTargets.length) {
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry, i) => {
            if (entry.isIntersecting) {
              setTimeout(() => entry.target.classList.add("in-view"), i * 60);
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
      );
      revealTargets.forEach((el) => observer.observe(el));
    } else {
      revealTargets.forEach((el) => el.classList.add("in-view"));
    }
  }
});

// Channel tracking: ?src=note|tiktok remembers the visitor source and swaps the Amazon tracking ID on click.
(function () {
  var IDS = { note: 'hide0122-note-22', tiktok: 'hide0122-tiktok-22', x: 'hide0122-x-22' };
  try {
    var s = new URLSearchParams(location.search).get('src');
    if (s && IDS[s]) sessionStorage.setItem('gn_src', s);
  } catch (e) {}
  function current() {
    try { var s = sessionStorage.getItem("gn_src"); return s && IDS[s] ? IDS[s] : null; } catch (e) { return null; }
  }
  function swap(a) {
    var id = current();
    if (!id || !a || !a.href) return;
    if (a.href.indexOf('amazon.co.jp') < 0 || a.href.indexOf('tag=hide0122-22') < 0) return;
    a.href = a.href.replace('tag=hide0122-22', 'tag=' + id);
  }
  ['mousedown', 'touchstart', 'keydown', 'click'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a') : null;
      swap(a);
    }, true);
  });
})();


// PWA install banner (sitewide) + service worker registration.
(function () {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js").catch(function () {});
    });
  }

  function isStandalone() {
    try {
      return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    } catch (e) {
      return false;
    }
  }
  function isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  }

  if (isStandalone()) return;

  var deferredPrompt = null;
  var banner = null;

  function buildBanner(innerHtml) {
    var el = document.createElement("div");
    el.className = "install-banner";
    el.innerHTML = innerHtml;
    // On the homepage, show it where the old scrolling ticker used to be (right after the hero);
    // every other page has no hero, so fall back to right after the header.
    var anchor = document.querySelector(".hero") || document.querySelector(".site-header");
    if (anchor) anchor.insertAdjacentElement("afterend", el);
    else document.body.insertBefore(el, document.body.firstChild);
    requestAnimationFrame(function () { el.classList.add("is-visible"); });
    return el;
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (isIOS()) {
      banner = buildBanner(
        '<div class="install-banner-row">' +
          '<div class="install-banner-text">📌 GEARNOTEをホーム画面に追加できます' +
            '<ul class="install-banner-steps"><li>① 画面下の「共有」ボタンをタップ</li><li>② 「ホーム画面に追加」を選ぶ</li></ul>' +
          "</div>" +
        "</div>"
      );
      return;
    }
    // Android / desktop Chrome etc: wait for the real install prompt before showing anything.
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      deferredPrompt = e;
      if (banner) return;
      banner = buildBanner(
        '<div class="install-banner-row">' +
          '<div class="install-banner-text">📌 GEARNOTEをホーム画面に追加すると、次回からすぐ開けます</div>' +
          '<button type="button" class="install-banner-btn">ホーム画面に追加</button>' +
        "</div>"
      );
      var installBtn = banner.querySelector(".install-banner-btn");
      installBtn.addEventListener("click", function () {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        deferredPrompt.userChoice.finally(function () {
          deferredPrompt = null;
          banner.classList.remove("is-visible");
        });
      });
    });
  });
})();

// 比較リスト（商品ページのボタンとヘッダーのリンク）
(function () {
  var s = document.createElement("script");
  s.src = "js/compare-list.js";
  s.defer = true;
  document.head.appendChild(s);
  var r = document.createElement("script");
  r.src = "js/recent-views.js";
  r.defer = true;
  document.head.appendChild(r);
})();

// 2026-12-23 UX helpers (HTMLは変えずに表示だけ補う): ガイド目次 / 表の見やすさ(スマホ) / スキップリンク / メニューの状態 / 全ガイド・ランキングへの入口
(function () {
  function ready(fn) { if (document.readyState !== "loading") fn(); else document.addEventListener("DOMContentLoaded", fn); }
  ready(function () {
    // 1) スキップリンク
    try {
      var firstSec = document.querySelector("header.site-header ~ .wrap, header.site-header ~ section, header.site-header ~ main");
      if (firstSec && !document.getElementById("main-content")) {
        var nxt = document.querySelector("header.site-header ~ section") || firstSec;
        // 2026-12-23: ヘッダーとフッターの間を <main> で包む（スクリーンリーダーの「本文へ移動」用）
        var hd = document.querySelector("header.site-header"), ft = document.querySelector("footer.site-footer");
        if (hd && ft && hd.parentNode === ft.parentNode && !document.querySelector("main")) {
          var mn = document.createElement("main"); mn.id = "main-content";
          hd.parentNode.insertBefore(mn, ft);
          var cur = hd.nextSibling, mv = [];
          while (cur && cur !== mn) { mv.push(cur); cur = cur.nextSibling; }
          mv.forEach(function (n) { if (n.nodeType === 1 && (n.tagName === "SCRIPT" || n.tagName === "NOSCRIPT")) return; mn.appendChild(n); });
          nxt = mn;
        } else { nxt.id = nxt.id || "main-content"; }
        var sk = document.createElement("a");
        sk.href = "#" + nxt.id; sk.className = "skip-link"; sk.textContent = "本文へ移動";
        document.body.insertBefore(sk, document.body.firstChild);
      }
    } catch (e) {}
    // 2) メニューボタンの開閉状態
    try {
      var tg = document.querySelector(".nav-toggle"), nv = document.querySelector(".main-nav");
      if (tg && nv) {
        tg.setAttribute("aria-expanded", "false");
        new MutationObserver(function () { tg.setAttribute("aria-expanded", nv.classList.contains("open") ? "true" : "false"); })
          .observe(nv, { attributes: true, attributeFilter: ["class"] });
      }
    } catch (e) {}
    // 3) スマホのメニューに「すべてのガイド」「すべてのランキング」を足す
    try {
      var items = document.querySelectorAll(".main-nav .nav-item.has-sub");
      items.forEach(function (it) {
        var top = it.querySelector("a.nav-top"); var sub = it.querySelector(".nav-sub-in");
        if (!top || !sub) return;
        var h = top.getAttribute("href");
        var label = h === "guides" ? "すべての選び方ガイド" : h === "rankings" ? "すべてのランキング・比較" : h === "all-products" ? "すべてのジャンル" : null;
        if (!label) return;
        if (sub.querySelector('a[href="' + h + '"]')) return;
        var a = document.createElement("a"); a.href = h; a.textContent = label; a.className = "nav-sub-all";
        sub.insertBefore(a, sub.firstChild);
      });
    } catch (e) {}
    // 3b) 「ジャンル別」のメニューに全ジャンルを並べる（HTMLは2件だけなので表示時に補う）
    try {
      var CATS = [["category-audio","イヤホン・オーディオ"],["category-home","生活家電"],["category-smart","ガジェット・スマホ・PC"],["category-beauty","美容・健康"],["category-food","食べ物"],["category-drinks","飲料"],["category-daily","日用品・消耗品"],["category-baby","ベビー・キッズ"],["category-care","介護用品"],["category-fashion","ファッション"],["category-pets","ペット用品"],["category-sports","スポーツ・アウトドア"],["category-books","本・文房具"],["category-car","車・バイク用品"],["category-kitchen","キッチン用品"],["category-toys","おもちゃ"],["category-games","ゲーム"]];
      var ni = [].slice.call(document.querySelectorAll(".main-nav .nav-item.has-sub")).filter(function (it) { var a = it.querySelector("a.nav-top"); return a && a.getAttribute("href") === "all-products"; })[0];
      if (ni) {
        var sb = ni.querySelector(".nav-sub-in");
        if (sb && !sb.querySelector('a[href="category-audio"]')) {
          var have = {}; [].forEach.call(sb.querySelectorAll("a"), function (x) { have[x.getAttribute("href")] = 1; });
          var anchorEl = sb.querySelector('a[href="new-arrivals"]');
          CATS.forEach(function (c) {
            if (have[c[0]]) return;
            var a = document.createElement("a"); a.href = c[0]; a.textContent = c[1];
            sb.insertBefore(a, anchorEl || null);
          });
          sb.classList.add("nav-sub-cols");
        }
      }
    } catch (e) {}
    // 3c) 一覧のサムネイル画像は、すぐ隣に商品名の文字があるので読み上げ用の説明を空にする（二重読みを防ぐ）
    try {
      [].forEach.call(document.querySelectorAll("a.cat-product-item img.cat-product-thumb, a.compare-row img.compare-row-thumb"), function (im) {
        if (im.getAttribute("alt")) im.setAttribute("alt", "");
      });
    } catch (e) {}
    // 4) ガイドの目次(見出し6つ以上のときだけ)
    try {
      if (document.querySelector(".pd-deep")) {
        var hs = [].slice.call(document.querySelectorAll(".pd-deep .pd-deep-heading"));
        if (hs.length >= 6 && !document.querySelector(".pd-toc")) {
          var det = document.createElement("details"); det.className = "pd-toc";
          var sm = document.createElement("summary"); sm.textContent = "この記事の目次（" + hs.length + "項目）"; det.appendChild(sm);
          var ol = document.createElement("ol");
          hs.forEach(function (h, i) {
            var sec = h.closest(".pd-deep-section") || h;
            if (!sec.id) sec.id = "sec-" + (i + 1);
            var li = document.createElement("li"), a = document.createElement("a");
            a.href = "#" + sec.id;
            a.textContent = h.textContent.replace(/^\s*\d+\s*/, "").trim();
            li.appendChild(a); ol.appendChild(li);
          });
          det.appendChild(ol);
          var deep = document.querySelector(".pd-deep");
          deep.insertBefore(det, deep.firstChild);
        }
      }
    } catch (e) {}
    // 4b) カテゴリページ: 小ジャンルへのジャンプバー（3つ以上あるとき）
    try {
      var sgs = [].slice.call(document.querySelectorAll(".cat-subgroup"));
      if (sgs.length >= 3 && !document.querySelector(".cat-jump")) {
        var bar = document.createElement("nav"); bar.className = "cat-jump"; bar.setAttribute("aria-label", "ジャンル内の小分類");
        var lab = document.createElement("span"); lab.className = "cat-jump-label"; lab.textContent = "小分類へ移動："; bar.appendChild(lab);
        sgs.forEach(function (g, i) {
          var t = g.querySelector(".cat-subgroup-title"); if (!t) return;
          if (!g.id) g.id = "sub-" + (i + 1);
          var a = document.createElement("a"); a.href = "#" + g.id;
          a.textContent = t.textContent.replace(/\(\d+\)/, "").trim();
          bar.appendChild(a);
        });
        var firstTab = document.querySelector(".cat-tab");
        var anchor = firstTab ? firstTab.parentNode : sgs[0];
        anchor.parentNode.insertBefore(bar, anchor);
      }
    } catch (e) {}
    // 5) 表: 全行同じ値の列は、スマホでは隠す / 先頭が「商品」の表は商品名の列を固定
    try {
      document.querySelectorAll("table.compare-table.guide-table").forEach(function (t) {
        if (!t.tHead || !t.tBodies[0]) return;
        var heads = [].slice.call(t.tHead.rows[0].cells);
        if (heads.length < 5) return;
        var rows = [].slice.call(t.tBodies[0].rows);
        if (rows.length < 4) return;
        if (heads[0].textContent.trim() === "商品") t.classList.add("gt-sticky");
        for (var c = 1; c < heads.length; c++) {
          var first = null, same = true;
          for (var r = 0; r < rows.length; r++) {
            var cell = rows[r].cells[c]; if (!cell) { same = false; break; }
            var tx = cell.textContent.replace(/\s+/g, " ").trim();
            if (first === null) first = tx; else if (tx !== first) { same = false; break; }
          }
          if (same && first && first !== "記載なし") {
            heads[c].classList.add("gt-uniform");
            rows.forEach(function (r) { if (r.cells[c]) r.cells[c].classList.add("gt-uniform"); });
            var cap = t.parentNode.querySelector(".gt-uniform-note");
            if (!cap) {
              cap = document.createElement("p"); cap.className = "gt-uniform-note pd-source-note";
              t.parentNode.parentNode.insertBefore(cap, t.parentNode.nextSibling);
            }
            cap.textContent = "※ 「" + heads[c].textContent.trim() + "」は全行「" + first + "」です（スマホでは表から省いています）。";
          }
        }
      });
    } catch (e) {}
  });
})();

// 2026-12-23: 「先頭へ」ボタン（画面の高さの約6倍より長いページだけ）
(function () {
  window.addEventListener('load', function () {
    try {
      var h = document.documentElement.scrollHeight;
      if (!(h > window.innerHeight * 6)) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'to-top-btn'; b.setAttribute('aria-label', 'ページの先頭へ戻る'); b.textContent = '\u2191';
      b.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
      document.body.appendChild(b);
      var on = function () { b.classList.toggle('show', window.scrollY > window.innerHeight * 1.5); };
      window.addEventListener('scroll', on, { passive: true }); on();
    } catch (e) {}
  });
})();

// 2026-12-23: Escapeキーでナビのドロップダウンを閉じる / 購入バーに名前（role）を付ける
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  var a = document.activeElement;
  if (a && a.closest && a.closest('.main-nav .nav-item')) { a.blur(); }
});
document.addEventListener('DOMContentLoaded', function () {
  var sc = document.querySelector('.pd-sticky-cta'); if (sc && !sc.getAttribute('role')) sc.setAttribute('role', 'region');
});
