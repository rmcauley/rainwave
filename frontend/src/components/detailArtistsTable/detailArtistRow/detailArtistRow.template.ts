import type { detailArtistRowContext } from './detailArtistRow.context';
function detailArtistRowTemplate(context: detailArtistRowContext) {
  const v1 = document.createElement('div');
  v1.className = 'detail-table-row';
  v1.setAttribute('title', context.name);
  const v2 = document.createElement('a');
  v2.appendChild(document.createTextNode(context.name));
  v2.href = `#!/artist/` + context.id;
  v1.appendChild(v2);
  return { $root: v1, name: v2 };
}
export { detailArtistRowTemplate };
