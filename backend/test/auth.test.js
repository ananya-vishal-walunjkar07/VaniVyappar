import jwt from 'jsonwebtoken';
import request from 'supertest';
import { makeTestApp, loginAsOwner, authHeader } from './helpers/testApp.js';
import { config } from '../src/config.js';

describe('auth', () => {
  test('owner can log in and receives businessId claim', async () => {
    const { app } = makeTestApp();
    const body = await loginAsOwner(app);
    expect(body.businessId).toBe('11111111-1111-1111-1111-111111111111');
    const claims = jwt.verify(body.accessToken, config.jwtSecret);
    expect(claims.type).toBe('access');
    expect(claims.businessId).toBe(body.businessId);
    const refresh = jwt.verify(body.refreshToken, config.jwtSecret);
    expect(refresh.type).toBe('refresh');
  });

  test('wrong PIN is rejected with 401', async () => {
    const { app } = makeTestApp();
    const res = await request(app).post('/api/auth/login').send({ phone: '9999999999', pin: '0000' });
    expect(res.status).toBe(401);
    expect(res.body.detail).toMatch(/invalid/i);
  });

  test('refresh returns a new access token with the same businessId', async () => {
    const { app } = makeTestApp();
    const login = await loginAsOwner(app);
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: login.refreshToken });
    expect(res.status).toBe(200);
    expect(jwt.verify(res.body.accessToken, config.jwtSecret).businessId).toBe(login.businessId);
  });

  test('an access token cannot be used as a refresh token', async () => {
    const { app } = makeTestApp();
    const login = await loginAsOwner(app);
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: login.accessToken });
    expect(res.status).toBe(401);
  });

  test('data endpoints require a bearer access token', async () => {
    const { app } = makeTestApp();
    expect((await request(app).get('/api/inventory')).status).toBe(401);
    expect((await request(app).get('/api/inventory').set(authHeader('garbage'))).status).toBe(401);
  });

  test('a deactivated user loses access on the next request', async () => {
    const { app, repo } = makeTestApp();
    const login = await loginAsOwner(app);
    repo.data.users[0].active = false;
    const res = await request(app).get('/api/inventory').set(authHeader(login.accessToken));
    expect(res.status).toBe(401);
  });

  test('a token scoped to another business cannot read this tenant', async () => {
    const { app, cfg } = makeTestApp();
    const foreign = jwt.sign(
      { sub: 'unknown', businessId: '33333333-3333-4333-8333-333333333333', role: 'owner', type: 'access' },
      cfg.jwtSecret,
      { expiresIn: '5m' },
    );
    expect((await request(app).get('/api/inventory').set(authHeader(foreign))).status).toBe(401);
  });

  test('login is rate limited after 5 attempts in 60 seconds', async () => {
    const { app } = makeTestApp();
    for (let i = 0; i < 5; i += 1) {
      await request(app).post('/api/auth/login').send({ phone: '9999999999', pin: '0000' });
    }
    const res = await request(app).post('/api/auth/login').send({ phone: '9999999999', pin: '1234' });
    expect(res.status).toBe(429);
  });

  test('register creates a new business + owner and allows login by phone or email', async () => {
    const { app } = makeTestApp();
    const reg = await request(app).post('/api/auth/register').send({
      fullName: 'Rajesh Gupta',
      shopName: 'Gupta Kirana',
      shopType: 'Kirana shop',
      email: 'Rajesh@GuptaKirana.com',
      phone: '9876543210',
      pin: '4321',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.accessToken).toBeTruthy();
    expect(reg.body.refreshToken).toBeTruthy();
    expect(reg.body.businessId).toBeTruthy();

    const byPhone = await request(app).post('/api/auth/login').send({ phone: '9876543210', pin: '4321' });
    expect(byPhone.status).toBe(200);
    expect(byPhone.body.businessId).toBe(reg.body.businessId);

    const byEmail = await request(app).post('/api/auth/login').send({ phone: 'rajesh@guptakirana.com', pin: '4321' });
    expect(byEmail.status).toBe(200);
    expect(byEmail.body.businessId).toBe(reg.body.businessId);

    const dup = await request(app).post('/api/auth/register').send({
      fullName: 'Another',
      shopName: 'Another Shop',
      phone: '9876543210',
      pin: '1111',
    });
    expect(dup.status).toBe(409);
  });
});
