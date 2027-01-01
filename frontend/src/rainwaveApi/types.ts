import type { components, paths } from './rainwave-openapi';

type RainwaveAction = keyof {
  [
    K in keyof paths as paths[K] extends { post: unknown }
      ? K extends `/${infer Rest}`
        ? Rest
        : K
      : never
  ]: unknown;
};

type RainwaveParams<A extends RainwaveAction> = paths[`/${A}`] extends {
  post: { requestBody: { content: { 'application/json': infer T } } };
}
  ? T
  : undefined;

type RainwaveResponse<A extends RainwaveAction> =
  paths[`/${A}`]['post']['responses']['default']['content']['application/json'];

type TimelineEntry = components['schemas']['_timeline_entry'];
type TimelineSong = components['schemas']['_timeline_song'];
type RainwaveUser = components['schemas']['user'];
type RainwaveBootstrap = components['schemas']['_bootstrap_response'];

type RainwaveCallback<T extends keyof components['schemas']> = (
  result: components['schemas'][T],
) => void;

export type {
  RainwaveAction,
  RainwaveParams,
  RainwaveResponse,
  TimelineEntry,
  RainwaveBootstrap,
  TimelineSong,
  RainwaveUser,
  RainwaveCallback,
};
