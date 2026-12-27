import type { components } from '../../../rainwaveApi/rainwave-openapi';

interface detailTableRowContext {
  title: string;
  url: string | null;
  artists: Array<components['schemas']['_artist']>;
  cool: boolean;
}

export type { detailTableRowContext };
