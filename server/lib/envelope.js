import { envelope } from '../../src/api/client.js';

/**
 * Answer with the { data, meta } envelope the screens already read.
 * `meta.kind` is provider, computed, estimated, fixture or user.
 */
export function send(res, data, meta) {
  res.json(
    envelope(data, {
      source: 'spacenova',
      sourceLabel: 'SpaceNova records',
      kind: 'user',
      ...meta,
    }),
  );
}
