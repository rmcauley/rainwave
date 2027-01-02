import type { components, paths } from '../rainwave-openapi';

type ApiPath = keyof paths;
type PostOperation<Path extends ApiPath> = paths[Path]['post'];
type JsonRequest<Path extends ApiPath> =
  PostOperation<Path> extends { requestBody: { content: { 'application/json': infer Body } } }
    ? Body
    : undefined;
type JsonResponse<Path extends ApiPath> =
  PostOperation<Path> extends {
    responses: { default: { content: { 'application/json': infer Response } } };
  }
    ? Response
    : never;

export type PowerHour = components['schemas']['admin_power_hour'];
export type PowerHourSong = components['schemas']['_admin_power_hour_song'];
export type Album = components['schemas']['_admin_album'];
export type AlbumSong = components['schemas']['_admin_album_song'];

export class RainwaveApiError extends Error {
  public readonly tlKey?: string;

  public constructor(message: string, tlKey?: string) {
    super(message);
    this.name = 'RainwaveApiError';
    this.tlKey = tlKey;
  }
}

interface Failure {
  success?: boolean;
  text?: string;
  tl_key?: string;
}

// Errors are either `{ error }` or a `*_result` with `success: false`.
function findFailure(payload: object): Failure | undefined {
  for (const [name, value] of Object.entries(payload) as [string, Failure | null][]) {
    if (name === 'error' && value) {
      return value;
    }

    if (name.endsWith('_result') && value?.success === false) {
      return value;
    }
  }

  return undefined;
}

// `sid` must be given for anything concerning a station: without it the server uses a cookie.
export async function postRainwave<Path extends ApiPath>(
  path: Path,
  body?: JsonRequest<Path>,
  sid?: number,
): Promise<JsonResponse<Path>> {
  const response = await fetch(`/api4${path}${sid === undefined ? '' : `?sid=${sid}`}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...(body as object), ...__DEV_AUTH__ }),
  });
  const httpError = `${response.status} ${response.statusText}`;
  const payload = (await response.json().catch(() => {
    throw new RainwaveApiError(`The server did not answer with JSON (${httpError}).`);
  })) as JsonResponse<Path>;
  const failure = findFailure(payload as object);

  if (failure || !response.ok) {
    throw new RainwaveApiError(failure?.text || failure?.tl_key || httpError, failure?.tl_key);
  }

  return payload;
}
