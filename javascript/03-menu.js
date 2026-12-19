/* Encounter Coffee Beans — サイドメニュー開閉（全ページ共通）

   本（02-book.js）はトップページにしか無いため、メニューの開閉だけを
   このファイルに分けて全ページで読み込みます。
   02-book.js 側にも同じ処理が入っていますが、二重登録は下の
   dataset.ecbBound で防いでいるので、両方読み込まれても問題ありません。 */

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

/* load を待たずに、DOMが使える時点で有効化する
   （BASEのテーマによっては load イベントが遅れる・発火済みのことがあるため） */
if (document.readyState === "loading"){
  document.addEventListener("DOMContentLoaded", initSideMenu);
} else {
  initSideMenu();
}
