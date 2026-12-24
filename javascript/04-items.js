/* Encounter Coffee Beans — 商品リストと商品ページの補助（Ver12・04-items.js／Ver13 で表記を日本語に／Ver16 で説明文の表／Ver20 で「戻る」の位置）

   ・トップの商品一覧
       商品名に「100g」「50g」が入っている同じ銘柄の商品を1行にまとめ、
       「100g ／ 50g」のボタン（価格つき）から、それぞれの商品ページへ進めるようにします。
   ・本のメニューの銘柄名を押したとき
       商品一覧の、その銘柄の行までスクロールします（行を少しの間だけ色付けします）。
       該当する行が無いとき（商品が非公開・未登録など）は、これまでどおり商品一覧の見出しへ移動します。
   ・商品ページ
       同じ銘柄の別の内容量（100g／50g）が公開されていれば、価格つきの切り替えボタンを出します。
   ・商品ページの説明文（Ver16）
       空行で区切られた段落のうち、すべての行が「項目：値」の段落（3行以上）だけを2列の表にします。
       BASE の商品説明は文字のまま登録し、表への変換はこのファイルが行います。
       「銘柄：」の行は本のメニューの名前を作るためのもの（05-book-data.js）なので、表には出しません（Ver20）。
   ・商品ページから商品一覧へ戻ったとき（Ver20）
       「← 商品一覧へ戻る」やブラウザの「戻る」で戻ると、見ていた銘柄の行までスクロールします。
   ・価格の表記（Ver13）
       BASE が出力する「¥1,150」を、商品一覧・商品ページでは「1,150円」と表示します。
       （カート・送料案内・決済画面は BASE の表示のため「¥」のままです）

   商品名の例：「グアテマラ レタナ 100g」「グアテマラ レタナ（50g）」「【50g】グアテマラ レタナ」
   02-book.js・03-menu.js の処理には手を加えず、このファイルだけで動きます。
   うまく動かない場合でも、BASE が出力した商品一覧（1商品1行）はそのまま表示されます。 */
(function(){
  "use strict";

  /* ── 商品名から「内容量（g）」と「銘柄名」を取り出す ── */
  var SIZE_RE = /[（(【\[［]?\s*([0-9０-９]+)\s*[gｇGＧ](?![a-zA-Zａ-ｚＡ-Ｚ])\s*[）)】\]］]?/;
  function toHalf(str){
    return String(str || "").replace(/[０-９]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); });
  }
  function keyOf(name){ return toHalf(name).replace(/[\s　]+/g, "").toLowerCase(); }
  function parseTitle(title){
    var t = String(title || "").replace(/[\s　]+/g, " ").trim();
    var m = t.match(SIZE_RE);
    if (!m) return null;
    var bean = (t.slice(0, m.index) + " " + t.slice(m.index + m[0].length))
      .replace(/[\s　]+/g, " ").trim()
      .replace(/^[\-–—・／\/|｜:：]+\s*|\s*[\-–—・／\/|｜:：]+$/g, "");
    if (!bean) return null;
    return { grams: parseInt(toHalf(m[1]), 10), bean: bean, key: keyOf(bean) };
  }
  /* 価格の表記：「¥1,150」→「1,150円」（Ver13）。形が違うときは変えずにそのまま返す */
  function yen(text){
    var t = String(text || "").trim();
    var m = t.match(/^[¥￥]\s*([0-9０-９,，]+)$/);
    return m ? toHalf(m[1]).replace(/，/g, ",") + "円" : t;
  }
  function localizePrices(){
    Array.prototype.forEach.call(document.querySelectorAll(".ecb-item__price, .ecb-detail__price"), function(p){
      var t = yen(p.textContent);
      if (t !== p.textContent.trim()) p.textContent = t;
    });
  }

  /* 銘柄名どうしの一致（「ドミニカ ラミレス」と「ドミニカ ラミレス農園」のような違いも同じとみなす） */
  function sameBean(a, b){ return !!a && !!b && (a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0); }

  function el(tag, attrs, children){
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function(k){
      if (attrs[k] == null) return;
      if (k === "text") e.textContent = attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function(c){ if (c) e.appendChild(c); });
    return e;
  }

  /* 商品一覧の1行（BASE が出力した li.ecb-item）から情報を読む */
  function readItem(li){
    var a = li.querySelector(".ecb-item__link");
    var nameEl = li.querySelector(".ecb-item__name");
    if (!a || !nameEl) return null;
    var info = parseTitle(nameEl.textContent);
    if (!info) return null;
    var img = li.querySelector(".ecb-item__thumb img");
    var price = li.querySelector(".ecb-item__price");
    info.li = li;
    info.href = a.getAttribute("href");
    info.price = price ? yen(price.textContent) : "";
    info.sold = !!li.querySelector(".ecb-item__sold");
    info.img = img ? img.getAttribute("src") : "";
    return info;
  }

  /* 内容量ボタン（現在の商品は is-current、売り切れは is-sold） */
  function sizeButton(it, current){
    var kids = [
      el("span", { "class": "ecb-size__g", text: it.grams + "g" }),
      it.price ? el("span", { "class": "ecb-size__price", text: it.price }) : null,
      it.sold ? el("span", { "class": "ecb-size__sold", text: "売り切れ" }) : null
    ];
    var cls = "ecb-size" + (current ? " is-current" : "") + (it.sold ? " is-sold" : "");
    return current
      ? el("span", { "class": cls, "aria-current": "true" }, kids)
      : el("a", { "class": cls, href: it.href }, kids);
  }

  /* 同じ内容量が2つ以上あるときは最初の1つだけ使い、大きい内容量から並べる */
  function uniqueSizes(items){
    var seen = {}, out = [];
    items.forEach(function(it){ if (!seen[it.grams]){ seen[it.grams] = 1; out.push(it); } });
    return out.sort(function(a, b){ return b.grams - a.grams; });
  }

  /* ── トップ：同じ銘柄の 100g／50g を1行にまとめる ── */
  function groupItemList(){
    var list = document.querySelector("#item-list .ecb-items");
    if (!list || list.getAttribute("data-ecb-grouped")) return;
    var rows = Array.prototype.filter.call(list.children, function(c){ return c.classList.contains("ecb-item"); });
    var order = [], groups = {}, found = false;
    rows.forEach(function(li){
      var it = readItem(li);
      if (!it){ order.push({ single: li }); return; }       // 内容量が書かれていない商品はそのまま
      found = true;
      var g = null;
      Object.keys(groups).some(function(k){ if (sameBean(k, it.key)){ g = groups[k]; return true; } return false; });
      if (!g){ g = groups[it.key] = { key: it.key, items: [] }; order.push(g); }
      g.items.push(it);
    });
    if (!found) return;

    var frag = document.createDocumentFragment();
    order.forEach(function(g){
      if (g.single){ frag.appendChild(g.single); return; }
      var sizes = uniqueSizes(g.items);
      var main = sizes[0];
      var withImg = sizes.filter(function(it){ return it.img; })[0];
      var allSold = sizes.every(function(it){ return it.sold; });
      var thumb = el("a", { "class": "ecb-item__thumb", href: main.href, "aria-label": main.bean + "（" + main.grams + "g）の商品ページ" }, [
        withImg ? el("img", { src: withImg.img, alt: main.bean, loading: "lazy" }) : null,
        allSold ? el("span", { "class": "ecb-item__sold", text: "売り切れ" }) : null
      ]);
      var body = el("div", { "class": "ecb-item__body" }, [
        el("a", { "class": "ecb-item__name", href: main.href, text: main.bean }),
        el("div", { "class": "ecb-sizes", role: "group", "aria-label": main.bean + "の内容量" },
           sizes.map(function(it){ return sizeButton(it, false); }))
      ]);
      frag.appendChild(el("li", { "class": "ecb-item ecb-item--group", "data-bean-key": g.key }, [thumb, body]));
    });
    list.innerHTML = "";
    list.appendChild(frag);
    list.setAttribute("data-ecb-grouped", "1");

    /* 他のページから「商品一覧」で来たときは、並べ替えで位置がずれるので合わせ直す
       （商品ページから戻ったときは returnToItem が、見ていた銘柄の行に合わせる） */
    if (location.hash === "#item-list" && !returnKey){
      var sec = document.getElementById("item-list");
      if (sec) sec.scrollIntoView();
    }
  }

  /* ── 本のメニューの銘柄名 → 商品一覧の該当する行へスクロール ── */
  function findRow(key){
    var rows = document.querySelectorAll("#item-list .ecb-item");
    for (var i = 0; i < rows.length; i++){
      var r = rows[i];
      var k = r.getAttribute("data-bean-key");
      if (!k){
        var nameEl = r.querySelector(".ecb-item__name");
        var info = nameEl ? parseTitle(nameEl.textContent) : null;
        k = info ? info.key : keyOf(nameEl ? nameEl.textContent : "");
      }
      if (sameBean(k, key)) return r;
    }
    return null;
  }
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* 本はページを作り直すことがあるため、ページ全体でクリックを受けて判定する */
  document.addEventListener("click", function(ev){
    var a = ev.target && ev.target.closest ? ev.target.closest("#book a[data-bean]") : null;
    if (!a) return;
    var row = findRow(keyOf(a.getAttribute("data-bean")));
    if (!row) return;                                    // 見つからないときは #item-list へ（これまでどおり）
    ev.preventDefault();
    row.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    row.classList.remove("is-target");
    void row.offsetWidth;
    row.classList.add("is-target");
    setTimeout(function(){ row.classList.remove("is-target"); }, 2200);
  }, true);

  /* ── 商品ページから戻ったとき、見ていた銘柄の行へ（Ver20） ──
     商品ページで銘柄を覚えておき（このタブの中だけ）、トップで一度だけ使います。
     サイドメニューの「商品一覧」から来たときは、これまでどおり商品一覧の先頭です。 */
  var LAST = "ecb-last-item", BACK = "ecb-back-link";
  function store(k, v){
    try {
      if (v === undefined){ var x = sessionStorage.getItem(k); sessionStorage.removeItem(k); return x || ""; }
      sessionStorage.setItem(k, v);
    } catch(e){ /* 使えない環境では、これまでどおりの動き */ }
    return "";
  }
  var returnKey = "";
  if (document.getElementById("item-list")){
    var lastItem = store(LAST), byLink = store(BACK);
    var nav = window.performance && performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
    if (lastItem && (byLink || (nav && nav.type === "back_forward"))) returnKey = lastItem;
    /* ブラウザが画面をそのまま復元したときは位置も戻っているので、覚えた銘柄だけ消す */
    window.addEventListener("pageshow", function(ev){ if (ev.persisted){ store(LAST); store(BACK); } });
  }
  function rememberItem(){
    var nameEl = document.querySelector(".ecb-detail__name");
    var a = document.querySelector(".ecb-detail__back a");
    if (!nameEl) return;
    var info = parseTitle(nameEl.textContent);
    var key = info ? info.key : keyOf(nameEl.textContent);
    store(LAST, key);
    window.addEventListener("pageshow", function(){ store(LAST, key); });
    if (a) a.addEventListener("click", function(){ store(LAST, key); store(BACK, "1"); });
  }
  function returnToItem(){
    if (!returnKey) return;
    var row = findRow(returnKey) || document.getElementById("item-list");
    var stop = false;
    function go(){ if (!stop) row.scrollIntoView({ behavior: "instant", block: row.id === "item-list" ? "start" : "center" }); }
    /* 本や画像の読み込みで高さが変わるため、少しの間だけ合わせ直す。お客様が動かしたらやめる */
    ["wheel", "touchstart", "keydown", "mousedown"].forEach(function(t){
      window.addEventListener(t, function(){ stop = true; }, { passive: true, once: true });
    });
    go();
    [150, 500, 1000].forEach(function(ms){ setTimeout(go, ms); });
    window.addEventListener("load", function(){ go(); setTimeout(go, 200); });
  }

  /* ── 商品ページ：同じ銘柄の別の内容量への切り替え ── */
  function sizeSelector(){
    var nameEl = document.querySelector(".ecb-detail__name");
    var priceEl = document.querySelector(".ecb-detail__price");
    if (!nameEl || !priceEl || !window.fetch || !window.DOMParser) return;
    var cur = parseTitle(nameEl.textContent);
    if (!cur) return;
    var back = document.querySelector(".ecb-detail__back a");
    var topUrl = back ? back.href.split("#")[0] : "/";
    fetch(topUrl, { credentials: "same-origin" })
      .then(function(r){ return r.ok ? r.text() : ""; })
      .then(function(html){
        if (!html) return;
        var doc = new DOMParser().parseFromString(html, "text/html");
        var opts = [];
        Array.prototype.forEach.call(doc.querySelectorAll("#item-list .ecb-item"), function(li){
          var it = readItem(li);
          if (it && sameBean(it.key, cur.key)) opts.push(it);
        });
        opts = opts.filter(function(it){ return it.grams !== cur.grams; });
        if (!opts.length) return;                          // 別の内容量が無ければ何も出さない
        opts.push({ grams: cur.grams, price: priceEl.textContent.trim(), href: location.href, sold: false, self: true });
        var box = el("div", { "class": "ecb-size-select" }, [
          el("p", { "class": "ecb-size-select__label", text: "内容量を選ぶ" }),
          el("div", { "class": "ecb-sizes", role: "group", "aria-label": "内容量" },
             uniqueSizes(opts).map(function(it){ return sizeButton(it, !!it.self); }))
        ]);
        priceEl.parentNode.insertBefore(box, priceEl.nextSibling);
      })
      .catch(function(){ /* 読み込めないときは何も出さない */ });
  }

  /* ── 商品ページ：説明文の「項目：値」が3行以上続く段落を2列の表にする（Ver16） ──
     BASE の商品説明は改行がそのまま出るので、空行で段落に分け、
     すべての行が「項目：値」の段落だけを表にします。ほかの段落は文章のまま表示します。 */
  function formatDetail(){
    var box = document.querySelector(".ecb-detail__text");
    if (!box || box.getAttribute("data-ecb-spec")) return;
    var text = box.innerHTML.replace(/\r\n?/g, "\n").replace(/<br\s*\/?>[ \t]*\n?/gi, "\n");
    var KV = /^([^：:<>]{1,8})[：:]\s*(.+)$/;
    var out = [];
    text.split(/\n[ \t\u3000]*\n/).forEach(function(block){
      var lines = block.split("\n").map(function(s){ return s.trim(); }).filter(Boolean);
      if (!lines.length) return;
      var rows = lines.map(function(l){ return l.match(KV); });
      if (lines.length >= 3 && rows.every(Boolean)){
        out.push('<table class="ecb-spec"><tbody>' + rows.filter(function(m){
          return m[1].trim() !== "銘柄";                    // 本のメニュー用の項目なので表には出さない（Ver20）
        }).map(function(m){
          return '<tr><th scope="row">' + m[1].trim() + '</th><td>' + m[2].trim() + '</td></tr>';
        }).join("") + '</tbody></table>');
      } else {
        out.push("<p>" + lines.join("<br>") + "</p>");
      }
    });
    box.innerHTML = out.join("");
    box.setAttribute("data-ecb-spec", "1");
  }

  function init(){
    localizePrices();
    groupItemList();
    sizeSelector();
    formatDetail();
    rememberItem();
    returnToItem();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
