import { createFileRoute } from '@tanstack/react-router';
import type { JSX } from 'react';

import { PowerHourDetail } from '../features/power-hours/PowerHourDetail';

export const Route = createFileRoute('/power-hours/$schedId')({ component: SelectedPowerHour });

function SelectedPowerHour(): JSX.Element {
  const { schedId } = Route.useParams();
  const { sid = 1 } = Route.useSearch();

  // The key resets dialogs and errors when another Power Hour is selected.
  return <PowerHourDetail key={schedId} schedId={Number(schedId)} sid={sid} />;
}
