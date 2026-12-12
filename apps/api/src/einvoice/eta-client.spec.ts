import { signerRefusal, tokenWho } from './eta-client';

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

describe('tokenWho', () => {
  const jwt = (claims: object) =>
    `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.sig`;

  it('names the taxpayer and the intermediary the sign-in is for', () => {
    const who = tokenWho(
      jwt({ taxpayerRIN: '772516634', IntermedRIN: '111111111', exp: 1 }),
    );
    expect(who).toContain('taxpayerRIN=772516634');
    expect(who).toContain('IntermedRIN=111111111');
    expect(who).not.toContain('exp');
  });

  it('a token it cannot read', () => {
    expect(tokenWho('not-a-jwt')).toBe('غير مذكور في تذكرة الدخول');
  });
});
