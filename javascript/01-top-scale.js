/* Encounter Coffee Beans — トップ演出の拡縮制御（01-top-scale.js） */
/* ── トップ枠（#top-frame）を画面幅に合わせて縮小（読み込み前に即実行） ── */
function fitTopFrame(){
  const frame = document.getElementById("top-frame");
  if (!frame) return;

  const BASE_W = 530, BASE_H = 480;
  const PC_MIN    = 900;   // ここ以上をPC扱い（03-menu.css のサイドバー表示と同じ基準）
  const SIDEBAR   = 240;   // 左サイドバーの幅
  const PC_MARGIN = 40;    // PC時に左右へ確保する余白
  const PC_MAX_W  = 800;   // PC時の最大幅（サイドメニューを除く）。これ以上は大きくしない

  const vw = document.documentElement.clientWidth;   // スクロールバーを除いた幅
  const isPC = vw >= PC_MIN;
  const avail = vw - (isPC ? SIDEBAR : 0);

  let s;
  if (isPC){
    const w = Math.min(PC_MAX_W, avail - PC_MARGIN * 2);   // 最大800px、狭い画面では左右40pxを残す
    s = Math.max(0.6, w / BASE_W);
  } else {
    s = Math.min(1, (avail - 32) / BASE_W);          // スマホは縮小のみ（左右16pxずつ残して中央に置く）
  }

  frame.style.transform = "scale(" + s + ")";
  frame.parentElement.style.height = (BASE_H * s) + "px";
}

fitTopFrame();
window.addEventListener("resize", fitTopFrame);
window.addEventListener("orientationchange", fitTopFrame);

