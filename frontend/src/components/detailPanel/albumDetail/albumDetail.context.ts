import type { api } from '../../../rainwaveApi/api';
import type { components } from '../../../rainwaveApi/rainwave-openapi';

type albumDetailContext = {
  album: components['schemas']['album'];
  isAllOnCooldown: boolean;
  hasCooldown: boolean;
  user: typeof api.user;
  ratingPercentileMessage: string | undefined;
  formattedRating: string | undefined;
};

export type { albumDetailContext };
