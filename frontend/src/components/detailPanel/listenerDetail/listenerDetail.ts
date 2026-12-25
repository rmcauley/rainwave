import { $l } from '../../../language';
import { api } from '../../../rainwaveApi/api';
import type { components } from '../../../rainwaveApi/rainwave-openapi';
import { ratingChart } from '../../horizontalStackChart/ratingChart';
import type { DetailRenderer } from '../detailPanel.context';
import { listenerDetailTemplate } from './listenerDetail.template';
import { listenerDetailByStationChart } from './listenerDetailByStationChart/listenerDetailByStationChart';
import { listenerDetailStationBarChart } from './listenerDetailStationBarChart/listenerPanelStationBarChart';

const listenerDetail: DetailRenderer<'listener'> = (payload) => {
  const listener = payload.listener;
  const template = listenerDetailTemplate({
    isSelf: api.userId === listener.user_id,
    listener,
    registrationYear: new Date(listener.regdate * 1000).getFullYear(),
  });

  const userDetail = template.userDetail;

  const ratingSpreadData = Object.fromEntries(
    listener.rating_spread.map(({ rating, ratings }) => [
      rating as keyof components['schemas']['_rating_histogram'],
      ratings,
    ]),
  ) as components['schemas']['_rating_histogram'];
  const ratingSpread = ratingChart(ratingSpreadData);
  if (ratingSpread) {
    userDetail.appendChild(ratingSpread);
  }

  const avgRatingByStation = new Map<number, number>();
  const ratingCompletionByStation = new Map<number, number>();
  listener.ratings_by_station.forEach((rbs) => {
    avgRatingByStation.set(rbs.sid, Number(rbs.average_rating));
    ratingCompletionByStation.set(rbs.sid, rbs.ratings);
  });

  userDetail.appendChild(
    listenerDetailStationBarChart(avgRatingByStation, $l('average_rating_by_station'), {
      max: 5,
      guidelineCount: 5,
    }),
  );

  userDetail.appendChild(
    listenerDetailByStationChart(listener.votes_by_station, 'votes', $l('votes_by_station')),
  );
  userDetail.appendChild(
    listenerDetailByStationChart(
      listener.requests_by_station,
      'requests',
      $l('requests_by_station'),
    ),
  );
  userDetail.appendChild(
    listenerDetailByStationChart(
      listener.requests_by_source_station,
      'requests',
      $l('requests_by_source_station'),
    ),
  );

  userDetail.appendChild(
    listenerDetailStationBarChart(ratingCompletionByStation, $l('ratings_completion_rate'), {
      max: 100,
      guidelineCount: 5,
      addShareToLabel: true,
    }),
  );

  return { header: listener.name, body: template.$root, detailSongRows: [] };
};

export { listenerDetail };
