import { $l } from '../../../language';
import type { albumDetailContext } from './albumDetail.context';

import './albumDetail.css';
function albumDetailTemplate(context: albumDetailContext) {
  const v1 = document.createDocumentFragment();
  const v2 = document.createElement('div');
  v2.className = 'album-detail';
  v1.appendChild(v2);
  const v3 = document.createElement('div');
  v3.className = 'album-detail-header';
  v2.appendChild(v3);
  const v4 = document.createElement('div');
  v4.className = 'album-detail-header-album-art';
  v3.appendChild(v4);
  const v5 = document.createElement('div');
  v5.className = 'album-detail-header-info';
  v3.appendChild(v5);
  let v13: HTMLElementTagNameMap['div'] | undefined;
  if (context.isAllOnCooldown) {
    const v6 = document.createElement('div');
    v6.className = 'album-detail-cooldown-explanation';
    v5.appendChild(v6);
    const v7 = document.createElement('span');
    v7.appendChild(document.createTextNode($l('album_all_cooldown')));
    v6.appendChild(v7);
    const v8 = document.createElement('sup');
    v8.appendChild(document.createTextNode(`?`));
    v6.appendChild(v8);
    v13 = v6;
  } else {
    let v12: HTMLElementTagNameMap['div'] | undefined;
    if (context.hasCooldown) {
      const v9 = document.createElement('div');
      v9.className = 'album-detail-cooldown-explanation';
      v5.appendChild(v9);
      const v10 = document.createElement('span');
      v10.appendChild(document.createTextNode($l('album_has_cooldown')));
      v9.appendChild(v10);
      const v11 = document.createElement('sup');
      v11.appendChild(document.createTextNode(`?`));
      v9.appendChild(v11);
      v12 = v9;
    }
    v13 = v12;
  }
  if (context.ratingPercentileMessage && context.formattedRating) {
    const v14 = document.createElement('div');
    v14.className = 'album-detail-rating-graph-label';
    v5.appendChild(v14);
    const v15 = document.createElement('span');
    v15.appendChild(document.createTextNode($l('album_rating_detail')));
    v14.appendChild(v15);
    const v16 = document.createElement('span');
    v16.appendChild(
      document.createTextNode(
        $l('rating_detail_numbers', {
          rating: context.formattedRating,
          count: context.album.rating_count,
          percentile: context.album.rating_rank_percentile,
          percentile_message: context.ratingPercentileMessage,
        }),
      ),
    );
    v14.appendChild(v16);
  }
  const v17 = document.createElement('div');
  v17.className = 'album-detail-header-ratings';
  v3.appendChild(v17);
  const v18 = document.createElement('div');
  v17.appendChild(v18);
  const v19 = document.createElement('div');
  v17.appendChild(v19);
  let v22: HTMLElementTagNameMap['div'] | undefined;
  if (context.album.rating_count) {
    const v20 = document.createElement('div');
    v20.className = 'album-detail-rating-graph';
    v1.appendChild(v20);
    const v21 = document.createElement('div');
    v20.appendChild(v21);
    v22 = v21;
  }
  return {
    $root: v1,
    header: v3,
    art: v4,
    albumCooldownExplanationLink: v13,
    userRating: v18,
    globalRating: v19,
    ratingGraph: v22,
  };
}
export { albumDetailTemplate };
