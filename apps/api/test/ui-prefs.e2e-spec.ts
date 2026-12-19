import { closeTestContext, createTestContext, TestContext } from './helpers';

/** Dec 2026: «إعداداتي»: each user's own screens, kept on the server for every device. */
describe("A user's own screens (e2e)", () => {
  let ctx: TestContext;
  let token: string;

  beforeAll(async () => {
    ctx = await createTestContext();
    token = (await ctx.userWithRole('3701', 'OPERATION', 'OPERATION')).token;
  });
  afterAll(() => closeTestContext(ctx));

  it('starts from the defaults, keeps what it is given as typed, and drops the rest', async () => {
    const start = await ctx.api(token).get('/api/me/ui-prefs').expect(200);
    expect(start.body).toEqual({
      columns: {},
      filters: {},
      favorites: [],
      startPage: '/',
      density: 'comfortable',
      rememberFilters: true,
    });
    const saved = await ctx
      .api(token)
      .put('/api/me/ui-prefs', {
        uiPrefs: {
          columns: {
            '/shipments:abc': { hidden: ['Client'], order: ['File', 'Client'] },
          },
          filters: {
            '/shipments': '?stage=arrived&search=msc',
            'http://evil': 'x',
          },
          favorites: [
            { path: '/shipments/12', label: 'HL26-0012' },
            { path: 'https://evil.example', label: 'x' },
          ],
          startPage: '/journal',
          density: 'compact',
          rememberFilters: false,
          extra: 'dropped',
        },
      })
      .expect(200);
    expect(saved.body).toEqual({
      columns: {
        '/shipments:abc': { hidden: ['Client'], order: ['File', 'Client'] },
      },
      filters: { '/shipments': '?stage=arrived&search=msc' },
      favorites: [{ path: '/shipments/12', label: 'HL26-0012' }],
      startPage: '/journal',
      density: 'compact',
      rememberFilters: false,
    });
    const again = await ctx.api(token).get('/api/me/ui-prefs').expect(200);
    expect(again.body).toEqual(saved.body);
  });
});
