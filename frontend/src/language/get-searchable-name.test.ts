import { describe, expect, it } from 'vitest';

import { makeSearchableString } from './get-searchable-name';

describe('make-searchable-name', () => {
  it('leaves a lowercase normal string alone', () => {
    expect(makeSearchableString('abcd123')).toBe('abcd123');
  });
});
