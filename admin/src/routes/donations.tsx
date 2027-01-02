import { Alert, Button, FormControlLabel, Stack, Switch, TextField } from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import type { JSX, SubmitEvent } from 'react';
import { useState } from 'react';

import { postRainwave } from '../api/rainwave';
import { PageSection } from '../components/PageSection';
import { RainwaveErrorAlert } from '../components/RainwaveErrorAlert';

export const Route = createFileRoute('/donations')({ component: DonationsPage });

function DonationsPage(): JSX.Element {
  const [donorId, setDonorId] = useState('');
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const donorValid = /^[1-9]\d*$/.test(donorId);
  const amountValid = /^-?\d+(\.\d{1,2})?$/.test(amount) && Number(amount) !== 0;

  const mutation = useMutation({
    mutationFn: () =>
      postRainwave(
        '/admin/add_donation',
        { donor_id: Number(donorId), amount: Number(amount), message, private: isPrivate },
        // Donations are not per station, but the API rejects the request without one.
        1,
      ),
    onSuccess: () => {
      setDonorId('');
      setAmount('');
      setMessage('');
      setIsPrivate(false);
    },
  });

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <PageSection title="Add Donation">
      <form onSubmit={submit}>
        <Stack spacing={2} sx={{ maxWidth: 600, alignItems: 'flex-start' }}>
          <TextField
            fullWidth
            label="Donor user ID"
            value={donorId}
            error={donorId !== '' && !donorValid}
            helperText="Numeric user ID."
            onChange={(event): void => setDonorId(event.target.value)}
          />
          <TextField
            fullWidth
            label="Amount"
            value={amount}
            error={amount !== '' && !amountValid}
            helperText="Up to two decimals. Use a negative number for an expense."
            onChange={(event): void => setAmount(event.target.value)}
          />
          <TextField
            fullWidth
            multiline
            minRows={4}
            label="Message"
            value={message}
            onChange={(event): void => setMessage(event.target.value)}
          />
          <FormControlLabel
            control={
              <Switch
                checked={isPrivate}
                onChange={(event): void => setIsPrivate(event.target.checked)}
              />
            }
            label="Private donation"
          />
          <Button
            type="submit"
            variant="contained"
            disabled={!donorValid || !amountValid || mutation.isPending}
          >
            Add Donation
          </Button>
          {mutation.isSuccess ? <Alert severity="success">Donation added.</Alert> : null}
          {mutation.error ? <RainwaveErrorAlert error={mutation.error} /> : null}
        </Stack>
      </form>
    </PageSection>
  );
}
