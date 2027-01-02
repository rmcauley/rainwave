import { createFileRoute } from '@tanstack/react-router';
import type { JSX } from 'react';

import { AlbumDetail } from '../features/albums/AlbumDetail';

export const Route = createFileRoute('/albums/$albumId')({ component: SelectedAlbum });

function SelectedAlbum(): JSX.Element {
  const { albumId } = Route.useParams();
  const { sid = 1 } = Route.useSearch();

  return <AlbumDetail key={`${sid}-${albumId}`} albumId={Number(albumId)} sid={sid} />;
}
