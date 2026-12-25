/* Encounter Coffee Beans — 本のメニューを商品データから作る（Ver19・05-book-data.js）

   トップページの商品一覧（BASE が出力する「公開中」の商品）を読み、本の目次と中のページを作り直します。
   商品ページ（BASE 管理画面）で商品名・価格・説明を直せば、本のメニューにもそのまま反映されます。

   ・どのページに載せるか … 商品説明の「焙煎度：」（無いときは商品名の中の焙煎度）
                              浅煎り／中煎り／中深煎り／深煎り の順にページを作ります（商品が無い焙煎度のページは作りません）
   ・本に出す名前        … 商品説明の「生産国：」と、下の SHORT_NAMES のうち商品名に入っている短い名前を並べたもの
                              （例：グアテマラ　レタナ。Ver20 で商品説明の「銘柄：」の行をやめたため）
                              どちらかが無いときは、商品名から内容量と焙煎度を除いたもの
   ・価格                 … 同じ銘柄の 100g／50g などをまとめ、内容量の大きい順に「100g 1,150円」の形で表示
   ・並び順               … 商品一覧の並び順（BASE 管理画面の商品の並び順）
   ・1ページに4銘柄まで。入りきらないときは「（つづき）」のページに送ります

   商品一覧に商品が1件も無いとき（販売前・すべて非公開のとき）や、焙煎度が読み取れないときは、
   テンプレートに書いてある本（手書きの控え）をそのまま表示します。

   本のめくり（02-book.js）は、ページの読み込みが終わった時点の本の中身を使って作られます。
   このファイルはそれより前に動き、本の中身を入れ替えるだけです（02-book.js・04-items.js には手を加えていません）。
   04-items.js が商品一覧を並べ替える前に動く必要があるため、テンプレートでは 04-items.js より先に読み込みます。 */
(function(){
  "use strict";

  var book = document.getElementById("book");
  var list = document.querySelector("#item-list .ecb-items");
  if (!book || !list) return;

  var ROASTS = ["浅煎り", "中煎り", "中深煎り", "深煎り"];
  var ROAST_FIND = ["中深煎り", "中煎り", "深煎り", "浅煎り"];   // 「中深煎り」を先に探す（「深煎り」を含むため）
  var PER_PAGE = 4;
  /* 本に出す短い名前（Ver20）。商品名にこの言葉が入っていれば「生産国　短い名前」で表示する。
     新しい豆を増やすときは、ここに足す（足さないときは商品名がそのまま出る）。
     言葉の間の空白は、商品名と同じ半角1つにする */
  var SHORT_NAMES = ["シドラ", "ラミレス", "アマレロ", "マンデリン スマトラタイガー ブルーアイ", "イトゥンピ", "イザベラ", "ナリーニョ", "レタナ"];

  /* ── 文字の整え方（04-items.js と同じ考え方） ── */
  var SIZE_RE = /[（(【\[［]?\s*([0-9０-９]+)\s*[gｇGＧ](?![a-zA-Zａ-ｚＡ-Ｚ])\s*[）)】\]］]?/;
  function toHalf(str){
    return String(str || "").replace(/[０-９]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); });
  }
  function keyOf(name){ return toHalf(name).replace(/[\s　]+/g, "").toLowerCase(); }
  function sameBean(a, b){ return !!a && !!b && (a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0); }
  function clean(s){ return String(s || "").replace(/[\s　]+/g, " ").trim(); }
  function yen(text){
    var t = String(text || "").trim();
    var m = t.match(/^[¥￥]\s*([0-9０-９,，]+)$/);
    return m ? toHalf(m[1]).replace(/，/g, ",") + "円" : t;
  }
  function findRoast(text){
    for (var i = 0; i < ROAST_FIND.length; i++){ if (String(text || "").indexOf(ROAST_FIND[i]) >= 0) return ROAST_FIND[i]; }
    return "";
  }

  function shortName(title){
    for (var i = 0; i < SHORT_NAMES.length; i++){ if (String(title || "").indexOf(SHORT_NAMES[i]) >= 0) return SHORT_NAMES[i]; }
    return "";
  }

  /* 商品説明（BASE が改行を <br> にして出力）を「項目 → 値」に分ける */
  var KV = /^([^：:<>]{1,8})[：:]\s*(.+)$/;
  function readSpec(box){
    var spec = {};
    if (!box) return spec;
    var tmp = document.createElement("textarea");
    tmp.innerHTML = box.innerHTML.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "");
    tmp.value.split(/\r?\n/).forEach(function(line){
      var m = line.trim().match(KV);
      if (m && !(m[1].trim() in spec)) spec[m[1].trim()] = m[2].trim();
    });
    return spec;
  }

  /* ── 商品一覧（BASE が出力したままの li.ecb-item）を読む ── */
  var groups = [];
  Array.prototype.forEach.call(list.children, function(li){
    if (!li.classList || !li.classList.contains("ecb-item")) return;
    var nameEl = li.querySelector(".ecb-item__name");
    var priceEl = li.querySelector(".ecb-item__price");
    if (!nameEl) return;
    var title = clean(nameEl.textContent);
    var spec = readSpec(li.querySelector(".ecb-item__detail"));

    var m = title.match(SIZE_RE);
    var grams = m ? parseInt(toHalf(m[1]), 10) : null;
    var bean = m ? clean(title.slice(0, m.index) + " " + title.slice(m.index + m[0].length))
                     .replace(/^[\-–—・／\/|｜:：]+\s*|\s*[\-–—・／\/|｜:：]+$/g, "")
                 : title;
    var roast = findRoast(spec["焙煎度"]) || findRoast(title);
    if (!roast || !bean) return;                                   // 焙煎度が分からない商品は本に載せない

    var brand = spec["銘柄"] || shortName(bean);                    // 「銘柄：」の行があればそちらを優先
    var label = (spec["生産国"] && brand) ? clean(spec["生産国"]) + "　" + clean(brand)
              : clean(bean.replace(roast, ""));
    var key = keyOf(bean);
    var g = null;
    groups.some(function(x){ if (sameBean(x.key, key)){ g = x; return true; } return false; });
    if (!g){ g = { key: key, bean: bean, label: label, roast: roast, sizes: [] }; groups.push(g); }
    if (!g.sizes.some(function(s){ return s.grams === grams; })){
      g.sizes.push({ grams: grams, price: priceEl ? yen(priceEl.textContent) : "" });
    }
  });
  if (!groups.length) return;                                       // 商品が無いときは手書きの本のまま

  /* ── ページを組み立てる ── */
  function el(tag, cls, text){
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function page(title, items){
    var p = el("div", "page"), inner = el("div", "page-inner"), ul = el("ul", "menu-list");
    inner.appendChild(el("div", "eyebrow", title));
    items.forEach(function(li){ ul.appendChild(li); });
    inner.appendChild(ul);
    p.appendChild(inner);
    return p;
  }
  function beanItem(g){
    var a = el("a", null, g.label);
    a.setAttribute("href", "#item-list");
    a.setAttribute("data-bean", g.bean);                            // 商品一覧の該当する行へスクロールする目印（04-items.js）
    var prices = el("span", "prices");
    g.sizes.slice().sort(function(x, y){ return (y.grams || 0) - (x.grams || 0); }).forEach(function(s){
      prices.appendChild(el("span", null, s.grams ? s.grams + "g" : ""));
      prices.appendChild(el("span", null, s.price));
    });
    a.appendChild(prices);
    var li = el("li");
    li.appendChild(a);
    return li;
  }

  var contents = [], tocItems = [];
  ROASTS.forEach(function(r){
    var gs = groups.filter(function(g){ return g.roast === r; });
    if (!gs.length) return;
    tocItems.push({ roast: r, index: 2 + contents.length });          // 0：表紙、1：目次、2〜：中のページ
    for (var i = 0; i < gs.length; i += PER_PAGE){
      contents.push(page(i === 0 ? r : r + "（つづき）", gs.slice(i, i + PER_PAGE).map(beanItem)));
    }
  });
  if (!contents.length) return;

  var toc = page("目次", tocItems.map(function(t){
    var a = el("a", "toc-link", t.roast);
    a.setAttribute("href", "#menu");
    a.setAttribute("data-page", String(t.index));
    a.appendChild(el("span", "yen", "→"));
    var li = el("li");
    li.appendChild(a);
    return li;
  }));

  /* 表紙と裏表紙はそのまま残し、その間（目次と中のページ）を入れ替える */
  var pages = Array.prototype.filter.call(book.children, function(c){ return c.classList && c.classList.contains("page"); });
  if (pages.length < 2) return;
  var front = pages[0], back = pages[pages.length - 1];
  if (!front.classList.contains("cover") || !back.classList.contains("cover")) return;
  pages.slice(1, -1).forEach(function(p){ p.parentNode.removeChild(p); });
  book.insertBefore(toc, back);
  contents.forEach(function(p){ book.insertBefore(p, back); });
  book.setAttribute("data-ecb-source", "items");                    // 商品データから作った印（確認用）
})();
