import { Button, Stack, TextField } from '@mui/material';
import type { JSX, SubmitEvent } from 'react';
import { useState } from 'react';

interface AddByIdProps {
  label: string;
  disabled: boolean;
  onAdd: (id: number) => void;
}

export function AddById({ label, disabled, onAdd }: AddByIdProps): JSX.Element {
  const [text, setText] = useState('');
  const valid = /^[1-9]\d*$/.test(text);

  const submit = (event: SubmitEvent): void => {
    event.preventDefault();

    if (valid) {
      onAdd(Number(text));
      setText('');
    }
  };

  return (
    <form onSubmit={submit}>
      <Stack direction="row" spacing={1}>
        <TextField
          size="small"
          label={label}
          value={text}
          error={text !== '' && !valid}
          onChange={(event): void => setText(event.target.value)}
        />
        <Button type="submit" variant="outlined" disabled={disabled || !valid}>
          {`Add by ${label}`}
        </Button>
      </Stack>
    </form>
  );
}
