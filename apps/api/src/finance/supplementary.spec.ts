import { supplementNo } from './supplementary';

describe('supplementary STATEMENT numbers', () => {
  it('follows the first one, -1 replaced', () => {
    expect(supplementNo('IMP627709/2026-1', 2, 'EGP')).toBe('IMP627709/2026-2');
    expect(supplementNo('IMP627709/2026-1-USD', 3, 'USD')).toBe(
      'IMP627709/2026-3-USD',
    );
    expect(supplementNo('HL26-0003-1', 2, 'EGP')).toBe('HL26-0003-2');
  });

  it('keeps a number issued before the -1 whole', () => {
    expect(supplementNo('IMP627709/2026', 2, 'EGP')).toBe('IMP627709/2026-2');
    expect(supplementNo('HL26-0003', 2, 'EGP')).toBe('HL26-0003-2');
    expect(supplementNo('HL26-0001-USD', 2, 'USD')).toBe('HL26-0001-2-USD');
  });
});
