/* Encounter Coffee Beans — 本のめくり制御・サイドメニュー開閉（Ver14：表紙・裏表紙をパタンと開く／閉じる動きを追加） */
window.addEventListener("load", function(){
  if (typeof fitTopFrame === "function") fitTopFrame();   // 01-top-scale.js（トップ演出の拡縮）

  /* ── 本のサイズを画面に合わせて決める ──
     PC：見開き（2ページ分）の幅を「サイドメニューを除いた幅 − 左右余白」と 800px の小さい方に収める。
         縦も画面内に収まるように縮める。
     スマホ：基本 340×460。画面幅が狭い端末（幅 372px 未満）では左右16pxの余白を残して縮める。 */
  const BOOK_BASE_W = 340, BOOK_BASE_H = 460;
  const PC_MIN = 900, SIDEBAR = 240, PC_SIDE_MARGIN = 40, PC_MAX_SPREAD = 800;
  function isPC(){ return document.documentElement.clientWidth >= PC_MIN; }
  function calcBookSize(){
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    if (vw < PC_MIN){
      const w = Math.max(260, Math.min(BOOK_BASE_W, vw - 32));
      return { w: w, h: Math.round(w * BOOK_BASE_H / BOOK_BASE_W) };
    }
    const spread = Math.min(PC_MAX_SPREAD, vw - SIDEBAR - PC_SIDE_MARGIN * 2);
    let w = Math.floor(spread / 2);                               // 見開きなので半分が1ページ分
    const maxH = vh - 210;                                        // 見出し・ボタン・余白の分を引く
    if (w * BOOK_BASE_H / BOOK_BASE_W > maxH) w = Math.floor(maxH * BOOK_BASE_W / BOOK_BASE_H);
    w = Math.max(200, w);
    return { w: w, h: Math.round(w * BOOK_BASE_H / BOOK_BASE_W) };
  }
  function applyBookSize(size){
    document.documentElement.style.setProperty("--book-w", size.w + "px");
    document.documentElement.style.setProperty("--book-h", size.h + "px");
  }
  let bookSize = calcBookSize();
  applyBookSize(bookSize);

  /* ── 本のメニュー初期化 ── */
  const hint = document.querySelector(".hint");
  const bookWrap = document.querySelector(".book-wrap");
  if (typeof St === "undefined"){
    hint.textContent = "⚠ ライブラリの読み込みに失敗しました。接続を確認して再読み込みしてください。";
  } else {
    try{
      const FLIP_MS  = 600;   // めくりの時間
      const SLIDE_MS = 480;   // 本が横に移動する時間
      const FLOP_MS  = 720;   // Ver14：表紙・裏表紙をパタンと開く／閉じる時間（PC）
      const SP_UP_MS = 300, SP_DOWN_MS = 440;   // Ver14：スマホで裏表紙をパタンと閉じる時間（持ち上げる／倒れる）
      const PC_RISE_MS = 380;                   // Ver14：PCで裏表紙が持ち上がって開く時間（そのあと右へスライド）

      const prevBtn = document.getElementById("prev");
      const nextBtn = document.getElementById("next");
      const tapPrevBtn = document.getElementById("tapPrev");
      const tapNextBtn = document.getElementById("tapNext");

      /* ページのHTMLを最初に控えておく。
         めくりライブラリは作成後に大きさを変えられないため、画面サイズが変わったら
         本をいったん壊して、この控えから作り直す（Ver9：縮小時に右ページがずれる不具合の対策）。 */
      const PAGES_HTML = Array.prototype.map.call(
        document.querySelectorAll("#book .page"), p => p.outerHTML).join("");

      let pageFlip = null;
      let LAST = 0;
      function createBook(startPage){
        let el = document.getElementById("book");
        if (!el){
          el = document.createElement("div");
          el.id = "book";
          bookWrap.insertBefore(el, tapPrevBtn);
        }
        el.innerHTML = PAGES_HTML;
        pageFlip = new St.PageFlip(el, {
          width: bookSize.w,
          height: bookSize.h,
          size: "fixed",
          startPage: startPage || 0,
          showCover: true,
          mobileScrollSupport: false,
          showPageCorners: false,     /* ホバーでの角めくり・影を無効化 */
          maxShadowOpacity: .3,       /* 影を薄くして描画負荷を下げる */
          flippingTime: FLIP_MS
        });
        pageFlip.loadFromHTML(el.querySelectorAll(".page"));
        LAST = pageFlip.getPageCount() - 1;
        pageFlip.on("flip", e => {
          document.getElementById("current").textContent = e.data + 1;
          updateNav(e.data);
          if (flipWaiter) setTimeout(() => flipWaiter && flipWaiter(), 30);
        });
        pageFlip.on("changeState", (e) => {
          const flipping = (e.data !== "read");
          /* めくり中は重い背景描画を止める（02-book.css の .is-flipping） */
          bookWrap.classList.toggle("is-flipping", flipping);
          if (!flipping && flipWaiter) flipWaiter();
        });
        /* 目次リンク：指定ページへ移動（本を作り直すたびに付け直す） */
        el.querySelectorAll(".toc-link").forEach(a => {
          a.addEventListener("click", (ev) => {
            ev.preventDefault();
            const n = parseInt(a.dataset.page, 10);
            if (!isNaN(n)) goTo(n);
          });
        });
        const cur = curIdx();
        document.getElementById("current").textContent = cur + 1;
        document.getElementById("total").textContent = LAST + 1;
        updateNav(cur);
        snapTo(cur);
      }

      /* ── 本の位置（PCのみ効く。スマホでは CSS 側で無視される） ──
         center … 表紙・裏表紙（閉じた本を中央に置く）
         right  … 開いた状態の右ページ（左に空白ページ）
         Ver14：裏表紙も表紙と同じく中央に置く（以前は左半分の位置で止めていた） */
      function posFor(idx){
        if (idx <= 0 || idx >= LAST) return "center";
        return "right";
      }
      function setPos(pos, dur){
        bookWrap.style.setProperty("--slide-dur", (dur == null ? SLIDE_MS : dur) + "ms");
        bookWrap.dataset.pos = pos;
      }
      function setBlank(show){ bookWrap.classList.toggle("show-blank", show); }
      /* アニメーション無しで、いまのページに合った位置へ置く（初期表示・リサイズ時） */
      function snapTo(idx){
        bookWrap.classList.add("no-anim");
        setPos(posFor(idx), 0);
        setBlank(posFor(idx) === "right");
        void bookWrap.offsetWidth;                 // 反映させてから no-anim を外す
        bookWrap.classList.remove("no-anim");
      }
      const wait = (ms) => new Promise(r => setTimeout(r, ms));

      /* ── めくり完了を待つ ──
         changeState が "read"（待機）に戻る or flip イベント、どちらか早い方。
         どちらも来ない場合に備えて時間切れでも進める。 */
      let flipWaiter = null;
      function doFlip(action){
        return new Promise(resolve => {
          let done = false;
          const finish = () => { if (done) return; done = true; flipWaiter = null; clearTimeout(t); resolve(); };
          const t = setTimeout(finish, FLIP_MS + 500);
          flipWaiter = finish;
          try{ action(); }catch(e){ finish(); }
        });
      }

      function flipNextRaw(){ try{ pageFlip.flipNext(); }catch(e){ pageFlip.turnToNextPage(); } }
      function flipPrevRaw(){ try{ pageFlip.flipPrev(); }catch(e){ pageFlip.turnToPrevPage(); } }
      function flipToRaw(n){ try{ pageFlip.flip(n); }catch(e){ pageFlip.turnToPage(n); } }
      function curIdx(){ try{ return pageFlip.getCurrentPageIndex(); }catch(e){ return 0; } }

      /* ── 連打ガード：移動＋めくりの一連の動きが終わるまで次の操作を受け付けない ── */
      let busy = false;
      function setBusy(b){
        busy = b;
        bookWrap.classList.toggle("is-moving", b);
      }

      /* ── Ver14：表紙・裏表紙をパタンと開く／閉じる（PCの見開きのみ） ──
         表裏2面の「板」を一時的に重ね、綴じ目（見開きの中央）を軸に 180 度回転させます。
           表紙　：表＝表紙、裏＝表紙の内側（左ページの空白ページと同じ見た目）
           裏表紙：表＝最後のページ、裏＝裏表紙
         回転が終わったら、めくりライブラリ側のページを切り替えて板を外します。 */
      function pageClone(i){
        const tmp = document.createElement("div");
        tmp.innerHTML = PAGES_HTML;
        const p = tmp.querySelectorAll(".page")[i];
        p.removeAttribute("style");
        return p;
      }
      /* 白紙のページ（表紙の内側＝見開きの左ページと同じ見た目） */
      function blankPage(){
        const b = document.createElement("div");
        b.className = "page leaf-blank";
        return b;
      }
      function makeLeaf(frontIdx, backIdx){
        const leaf = document.createElement("div");
        leaf.className = "close-leaf";
        leaf.setAttribute("aria-hidden", "true");
        [["leaf-front", frontIdx], ["leaf-back", backIdx]].forEach(([cls, i]) => {
          const face = document.createElement("div");
          face.className = "leaf-face " + cls;
          if (i === "blank"){
            face.appendChild(blankPage());
          } else {
            face.appendChild(pageClone(i));
          }
          const shade = document.createElement("div");
          shade.className = "leaf-shade";
          face.appendChild(shade);
          leaf.appendChild(face);
        });
        return leaf;
      }
      const rot = (deg) => ({ transform: "perspective(2200px) rotateY(" + deg + "deg)" });
      /* 最後に少しだけ跳ね返って止まる（パタン） */
      const FLOP_CLOSE = [
        Object.assign(rot(0),    { easing: "cubic-bezier(.5,0,.92,.55)" }),
        Object.assign(rot(-180), { offset: .84, easing: "ease-out" }),
        Object.assign(rot(-175), { offset: .92, easing: "ease-in" }),
        rot(-180)
      ];
      const FLOP_OPEN = [
        Object.assign(rot(-180), { easing: "cubic-bezier(.5,0,.92,.55)" }),
        Object.assign(rot(0),    { offset: .84, easing: "ease-out" }),
        Object.assign(rot(-5),   { offset: .92, easing: "ease-in" }),
        rot(0)
      ];
      function shadeAnim(leaf, closing){
        const f = leaf.querySelector(".leaf-front .leaf-shade");
        const b = leaf.querySelector(".leaf-back .leaf-shade");
        const opt = { duration: FLOP_MS, fill: "forwards" };
        if (closing){
          f.animate([{opacity:0},{opacity:.35, offset:.45},{opacity:.35}], opt);
          b.animate([{opacity:.35},{opacity:.35, offset:.5},{opacity:0, offset:.84},{opacity:0}], opt);
        } else {
          b.animate([{opacity:0},{opacity:.35, offset:.45},{opacity:.35}], opt);
          f.animate([{opacity:.35},{opacity:.35, offset:.5},{opacity:0, offset:.84},{opacity:0}], opt);
        }
      }
      const nextFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      function placeBook(pos, blank){
        bookWrap.classList.add("no-anim");
        setPos(pos, 0);
        setBlank(blank);
        void bookWrap.offsetWidth;
        bookWrap.classList.remove("no-anim");
      }
      function showPage(i){
        try{ pageFlip.turnToPage(i); }catch(e){}
        document.getElementById("current").textContent = i + 1;
        updateNav(i);
      }
      /* ── Ver14：スマホの裏表紙（1ページずつの表示） ──
         左右に見開きの場所がないため、2段階で閉じます。
           ① 最後のページが、綴じ側（左端）を軸に手前へ持ち上がる
           ② 真横まで立ったところで、裏表紙が背表紙側（右端）を軸に、右から左へパタンと倒れてくる
         （PCで裏表紙が左側へ倒れて閉じるのと同じ向き）。
         戻るときは、裏表紙が右端を軸に持ち上がって開き、その下に最初から最後のページが見えています（liftBackCover）。 */
      function makeSingle(idx, hingeRight){
        const leaf = document.createElement("div");
        leaf.className = "close-leaf" + (hingeRight ? " hinge-right" : "");
        leaf.setAttribute("aria-hidden", "true");
        const face = document.createElement("div");
        face.className = "leaf-face leaf-front";
        face.appendChild(pageClone(idx));
        const shade = document.createElement("div");
        shade.className = "leaf-shade";
        face.appendChild(shade);
        leaf.appendChild(face);
        return leaf;
      }
      /* Ver14：裏表紙から戻る（スマホ・PC共通）
         裏表紙が背表紙側（右端）を軸に持ち上がって開き、その下には最初から最後のページが見えている。
         本物の本は板の下で先に最後のページへ切り替えておき、板（裏表紙）だけを動かします。 */
      async function liftBackCover(ms){
        const el = document.getElementById("book");
        const up = makeSingle(LAST, true);
        up.style.left = (el.getBoundingClientRect().left - bookWrap.getBoundingClientRect().left) + "px";   // 本のいまの位置に重ねる
        bookWrap.appendChild(up);
        await nextFrame();
        showPage(LAST - 1);                            // 板の下で、最後のページに切り替えておく
        await nextFrame();
        up.querySelector(".leaf-shade").animate([{opacity:0},{opacity:.4}], { duration: ms, fill: "forwards", easing: "ease-in" });
        await up.animate(spUp(1), { duration: ms, fill: "forwards" }).finished;
        up.remove();
      }
      /* sign：-1 は左端が軸（右側が手前に上がる）、+1 は右端が軸（左側が手前に上がる） */
      const spUp = (sign) => [ Object.assign(rot(0), { easing: "cubic-bezier(.45,0,.9,.6)" }), rot(90 * sign) ];
      const spDown = (sign) => [
        Object.assign(rot(90 * sign), { easing: "cubic-bezier(.5,0,.92,.55)" }),
        Object.assign(rot(0),         { offset: .8, easing: "ease-out" }),
        Object.assign(rot(6 * sign),  { offset: .9, easing: "ease-in" }),
        rot(0)
      ];
      async function spFlop(fromIdx, toIdx){
        const closing = toIdx > fromIdx;                // 裏表紙へ進むとき
        const upSign = closing ? -1 : 1;                // 閉じる：最後のページは左端が軸／戻る：裏表紙は右端が軸
        const downSign = closing ? 1 : -1;              // 閉じる：裏表紙は右端が軸／戻る：最後のページは左端が軸
        const el = document.getElementById("book");
        const up = makeSingle(fromIdx, upSign === 1);
        bookWrap.appendChild(up);
        await nextFrame();
        el.style.visibility = "hidden";
        up.querySelector(".leaf-shade").animate([{opacity:0},{opacity:.4}], { duration: SP_UP_MS, fill: "forwards", easing: "ease-in" });
        await up.animate(spUp(upSign), { duration: SP_UP_MS, fill: "forwards" }).finished;
        const down = makeSingle(toIdx, downSign === 1);
        down.style.transform = rot(90 * downSign).transform;   // 真横に立った状態から倒す
        bookWrap.appendChild(down);
        up.remove();
        down.querySelector(".leaf-shade").animate([{opacity:.4},{opacity:0, offset:.8},{opacity:0}], { duration: SP_DOWN_MS, fill: "forwards" });
        await down.animate(spDown(downSign), { duration: SP_DOWN_MS, fill: "forwards" }).finished;
        showPage(toIdx);
        el.style.visibility = "";
        await nextFrame();
        down.remove();
      }

      /* 表紙を開く：右半分の表紙が、パタンと左へ倒れて見開きになる（下には目次のページ） */
      async function openCover(){
        const leaf = makeLeaf(0, "blank");
        bookWrap.appendChild(leaf);
        await nextFrame();
        showPage(1);                                  // 板の下で、目次のページに切り替えておく
        shadeAnim(leaf, true);
        await leaf.animate(FLOP_CLOSE, { duration: FLOP_MS, fill: "forwards" }).finished;
        placeBook("right", true);                     // 板が落ちた位置に左ページ（空白ページ）を出す
        await nextFrame();
        leaf.remove();
      }
      /* 表紙へ戻る：左ページ（表紙の内側）が、パタンと右へ倒れて表紙になる */
      async function closeCover(){
        const leaf = makeLeaf(0, "blank");
        leaf.style.transform = rot(-180).transform;
        bookWrap.appendChild(leaf);
        await nextFrame();
        placeBook("right", false);                    // 板が持ち上がった後の左半分には何も残らない
        shadeAnim(leaf, false);
        await leaf.animate(FLOP_OPEN, { duration: FLOP_MS, fill: "forwards" }).finished;
        showPage(0);
        await nextFrame();
        leaf.remove();
      }
      /* 裏表紙へ：右ページが裏表紙ごと、パタンと左へ倒れて閉じる */
      async function flopClose(){
        const el = document.getElementById("book");
        const leaf = makeLeaf(LAST - 1, LAST);
        bookWrap.appendChild(leaf);
        el.style.visibility = "hidden";               // 右ページは板ごと閉じるので、下には何も残らない
        shadeAnim(leaf, true);
        await leaf.animate(FLOP_CLOSE, { duration: FLOP_MS, fill: "forwards" }).finished;
        showPage(LAST);
        placeBook("left", false);                     // 板が落ちた位置（左半分）に本物の裏表紙を置く
        el.style.visibility = "";
        await nextFrame();
        leaf.remove();
      }
      /* 裏表紙から戻る：左半分の裏表紙が、パタンと右へ倒れて最後のページになる */
      /* ── 指定ページへ移動（ボタン・タップ・目次リンク共通） ── */
      async function goTo(target){
        if (busy || !pageFlip) return;
        const from = curIdx();
        target = Math.max(0, Math.min(LAST, target));
        if (target === from) return;
        const forward = target > from;
        const step = (target === from + 1) ? flipNextRaw
                   : (target === from - 1) ? flipPrevRaw
                   : () => flipToRaw(target);
        setBusy(true);
        try{
          if (!isPC()){
            /* スマホ：その場でめくる。裏表紙へ進む・戻るときだけ、パタンと閉じる／開く（Ver14） */
            if (forward && target >= LAST){
              if (from < LAST - 1) await doFlip(() => flipToRaw(LAST - 1));
              await spFlop(LAST - 1, LAST);
            } else if (!forward && from >= LAST){
              await liftBackCover(SP_UP_MS);            // 裏表紙が持ち上がって開く（下は最初から最後のページ）
              if (target < LAST - 1) await doFlip(() => flipToRaw(target));
            } else {
              await doFlip(step);
            }
          } else if (forward && from === 0){
            /* 表紙を開く（Ver14）：中央 → 右へ移動してから、表紙をパタンと左へ開く */
            setPos("right");
            await wait(SLIDE_MS);
            await openCover();
            if (target >= LAST){
              if (LAST - 1 > 1) await doFlip(() => flipToRaw(LAST - 1));
              await flopClose(); setPos("center"); await wait(SLIDE_MS);
            } else if (target > 1){
              await doFlip(() => flipToRaw(target));
            }
          } else if (forward && target >= LAST){
            /* 裏表紙へ（Ver14）：表紙を開くときの逆。
               右ページを裏表紙ごとパタンと左へ閉じ、閉じた本を中央へ戻す */
            if (from < LAST - 1) await doFlip(() => flipToRaw(LAST - 1));
            await flopClose();
            setPos("center");
            await wait(SLIDE_MS);
          } else if (!forward && from >= LAST){
            /* 裏表紙から戻る（Ver14）：中央のまま裏表紙が持ち上がって開き（下は最初から最後のページ）、
               そのあと右へスライドして見開きに戻す */
            await liftBackCover(PC_RISE_MS);
            setBlank(true);
            setPos("right");
            await wait(SLIDE_MS);
            if (target <= 0){
              if (LAST - 1 > 1) await doFlip(() => flipToRaw(1));
              await closeCover(); setPos("center"); await wait(SLIDE_MS);
            } else if (target < LAST - 1){
              await doFlip(() => flipToRaw(target));
            }
          } else if (!forward && target <= 0){
            /* 表紙へ戻る（Ver14）：表紙をパタンと右へ閉じてから中央へ（開くときの逆） */
            if (from > 1) await doFlip(() => flipToRaw(1));
            await closeCover();
            setPos("center");
            await wait(SLIDE_MS);
          } else {
            /* 中のページどうし：位置はそのまま */
            await doFlip(step);
          }
        } finally {
          setBusy(false);
          updateNav(curIdx());
          if (pendingRebuild){ pendingRebuild = false; rebuildIfNeeded(); }
        }
      }

      const goPrev = () => goTo(curIdx() - 1);
      const goNext = () => goTo(curIdx() + 1);
      prevBtn.addEventListener("click", goPrev);
      nextBtn.addEventListener("click", goNext);
      tapPrevBtn.addEventListener("click", goPrev);
      tapNextBtn.addEventListener("click", goNext);

      /* 始端・終端では該当ボタンを無効化 */
      function updateNav(idx){
        const atStart = idx <= 0;
        const atEnd   = idx >= LAST;
        prevBtn.disabled = atStart; tapPrevBtn.disabled = atStart;
        nextBtn.disabled = atEnd;   tapNextBtn.disabled = atEnd;
      }

      createBook(0);

      /* ── 画面サイズが変わったら本を作り直す ──
         （PC⇔スマホの切り替え、ウィンドウの拡大縮小に追従。ページ位置はそのまま） */
      let pendingRebuild = false;
      function rebuildIfNeeded(){
        if (busy){ pendingRebuild = true; return; }   // 動きの途中なら終わってから
        const next = calcBookSize();
        if (next.w === bookSize.w && next.h === bookSize.h) return;
        const cur = curIdx();
        bookSize = next;
        applyBookSize(bookSize);
        try{ pageFlip.destroy(); }catch(e){}
        pageFlip = null;
        createBook(cur);
      }
      let resizeTimer = null;
      function scheduleRebuild(){
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(rebuildIfNeeded, 200);
      }
      window.addEventListener("resize", scheduleRebuild);
      window.addEventListener("orientationchange", scheduleRebuild);
      if (window.visualViewport) window.visualViewport.addEventListener("resize", scheduleRebuild);
    }catch(err){
      hint.textContent = "⚠ 初期化エラー: " + err.message;
      console.error(err);
    }
  }

  initSideMenu();
});

/* ── サイドメニュー開閉 ──
   本の初期化とは切り離して定義する。
   （同じ処理の中に置くと、本側でエラーが起きたときにメニューまで動かなくなるため） */
function initSideMenu(){
  const toggle  = document.getElementById("menuToggle");
  const menu    = document.getElementById("sideMenu");
  const overlay = document.getElementById("overlay");
  if (!toggle || !menu || !overlay) return;      // 要素が無い環境では何もしない
  if (toggle.dataset.ecbBound === "1") return;   // 二重登録の防止
  toggle.dataset.ecbBound = "1";

  const mtLabel = toggle.querySelector(".mt-label");
  function setMenu(open){
    menu.classList.toggle("open", open);
    overlay.classList.toggle("show", open);
    toggle.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", open);
    toggle.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
    if (mtLabel) mtLabel.textContent = open ? "閉じる" : "メニュー";   // Ver13：日本語表記
  }
  toggle.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
  overlay.addEventListener("click", () => setMenu(false));
  menu.querySelectorAll("a").forEach(a => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false); });
}

/* load を待たずに、DOMが使える時点でもメニューだけ先に有効化する
   （BASEのテーマによっては load イベントが遅れる・発火済みのことがあるため） */
if (document.readyState === "loading"){
  document.addEventListener("DOMContentLoaded", initSideMenu);
} else {
  initSideMenu();
}