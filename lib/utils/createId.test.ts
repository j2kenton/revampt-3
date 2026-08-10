import { createId } from './createId';

describe('createId', () => {
  it('returns a unique id on every call', () => {
    const ids = new Set(Array.from({ length: 500 }, () => createId()));

    expect(ids.size).toBe(500);
  });

  describe('without crypto.randomUUID (insecure context)', () => {
    const original = globalThis.crypto.randomUUID;

    beforeEach(() => {
      Object.defineProperty(globalThis.crypto, 'randomUUID', {
        value: undefined,
        configurable: true,
      });
    });

    afterEach(() => {
      Object.defineProperty(globalThis.crypto, 'randomUUID', {
        value: original,
        configurable: true,
      });
    });

    it('falls back to a generated id instead of throwing', () => {
      expect(() => createId()).not.toThrow();
      expect(createId()).toMatch(/^id-/);
    });

    it('still returns unique ids', () => {
      const ids = new Set(Array.from({ length: 200 }, () => createId()));

      expect(ids.size).toBe(200);
    });
  });
});
