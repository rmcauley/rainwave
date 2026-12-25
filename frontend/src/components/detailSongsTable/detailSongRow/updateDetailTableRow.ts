function setDetailTableRowsOnCooldown(el: HTMLElement, albumId: number): void {
  el.querySelectorAll(
    `.detail-table-row:not(.detail-table-row--cool)[data-album-id="${albumId}"]`,
  ).forEach((rowEl) => {
    rowEl.classList.add('detail-table-row--cool');
  });
}

export { setDetailTableRowsOnCooldown };
