import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';

import type { PowerHour } from '../../api/rainwave';

// Runs an action that answers with the updated (or newly copied) Power Hour.
export function usePowerHourMutation(schedId: number) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (action: () => Promise<{ admin_power_hour: PowerHour }>) => action(),
    onSuccess: async (result) => {
      const { sched_id: newId, sid } = result.admin_power_hour;

      queryClient.setQueryData(['admin', 'power-hour', newId], result);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'power-hours'] });

      if (newId !== schedId) {
        await navigate({
          to: '/power-hours/$schedId',
          params: { schedId: String(newId) },
          search: { sid },
        });
      }
    },
  });
}

export type PowerHourMutation = ReturnType<typeof usePowerHourMutation>;
