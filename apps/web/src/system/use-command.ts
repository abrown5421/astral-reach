// Sending a command from the System panel and its boards (AR-0143, AR-0144): the refusal stays to
// show beside the control that sent it.
import { useState } from 'react';
import { asApiError } from '../auth/form-errors';
import { useSendCommandMutation, type CommandInput } from '../galaxy/view-api';

export function useSystemCommand(galaxyId: string) {
  const [send, { isLoading }] = useSendCommandMutation();
  const [error, setError] = useState<string | undefined>();
  async function run(command: CommandInput): Promise<boolean> {
    const result = await send({ galaxyId, command });
    if ('error' in result) {
      setError(asApiError(result.error).message);
      return false;
    }
    setError(undefined);
    return true;
  }
  return { run, busy: isLoading, error };
}
