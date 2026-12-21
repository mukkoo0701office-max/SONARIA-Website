// 画面の隅に浮かぶボタン（目次・先頭へ戻る）が、重なってはいけない部品（data-float-clear を付けた所。体験版の小窓）に重なっているか
export function coversClearArea(button: HTMLElement | null) {
  if (!button) return false;
  const b = button.getBoundingClientRect();
  return Array.from(document.querySelectorAll("[data-float-clear]")).some((el) => {
    const r = el.getBoundingClientRect();
    return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
  });
}
