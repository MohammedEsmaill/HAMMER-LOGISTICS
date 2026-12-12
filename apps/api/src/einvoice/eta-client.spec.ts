import { signerRefusal } from './eta-client';

describe('signerRefusal', () => {
  it('a PIN the token refused: run setup again, not retried', () => {
    const text = JSON.stringify({ error: 'refused', code: 'PIN_REFUSED' });
    expect(signerRefusal(text, '123456789')).toContain('setup.bat');
    expect(signerRefusal(text, '123456789')).toContain('123456789');
  });

  it('a token not plugged in', () => {
    const text = JSON.stringify({ error: 'x', code: 'TOKEN_MISSING' });
    expect(signerRefusal(text, '123456789')).toContain('غير مركَّب');
  });

  it('any other refusal: its message, not its JSON', () => {
    expect(signerRefusal(JSON.stringify({ error: 'boom' }), '1')).toBe(
      'تعذّر توقيع الفاتورة: boom',
    );
    expect(signerRefusal('plain text', '1')).toBe(
      'تعذّر توقيع الفاتورة: plain text',
    );
  });
});
