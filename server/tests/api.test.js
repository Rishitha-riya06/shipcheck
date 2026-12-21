const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

const TEST_CI_KEY = 'test-ci-secret-key';
const TEST_JWT_SECRET = 'test-jwt-secret-key-for-jest';
let authToken;

beforeAll(() => {
  process.env.CI_API_KEY = TEST_CI_KEY;
  process.env.JWT_SECRET = TEST_JWT_SECRET;
  authToken = jwt.sign(
    { sub: '507f1f77bcf86cd799439011', email: 'dev@example.com' },
    TEST_JWT_SECRET,
    { expiresIn: '7d' }
  );
});

describe('API (no database)', () => {
  test('GET /api/health returns 200 ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('unknown route returns 404 JSON', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/not found/i);
  });

  test('POST /api/projects rejects too-short name with 400', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'a' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
    expect(res.body.details[0].field).toBe('name');
  });

  test('POST /api/ci/check returns 401 without x-api-key', async () => {
    const res = await request(app)
      .post('/api/ci/check')
      .send({ dockerfile: 'FROM node:20-alpine' });

    expect(res.status).toBe(401);
  });

  test('POST /api/ci/check returns 400 for empty dockerfile', async () => {
    const res = await request(app)
      .post('/api/ci/check')
      .set('x-api-key', TEST_CI_KEY)
      .send({ dockerfile: '' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  test('POST /api/ci/check passes a clean Dockerfile', async () => {
    const cleanDockerfile = [
      'FROM node:20-alpine',
      'WORKDIR /app',
      'COPY package*.json ./',
      'RUN npm ci',
      'COPY . .',
      'USER node',
      'HEALTHCHECK CMD wget -qO- http://localhost:3000/health || exit 1',
    ].join('\n');

    const res = await request(app)
      .post('/api/ci/check')
      .set('x-api-key', TEST_CI_KEY)
      .send({ dockerfile: cleanDockerfile, threshold: 85 });

    expect(res.status).toBe(200);
    expect(res.body.pass).toBe(true);
    expect(res.body.score).toBe(100);
    expect(res.body.status).toBe('Ready');
    expect(res.body.findings).toEqual([]);
  });

  test('POST /api/ci/check fails a risky Dockerfile below threshold', async () => {
    const riskyDockerfile = [
      'FROM ubuntu:latest',
      'ENV API_KEY=supersecret123',
      'RUN curl -s https://example.com/install.sh | sh',
      'EXPOSE 22',
    ].join('\n');

    const res = await request(app)
      .post('/api/ci/check')
      .set('x-api-key', TEST_CI_KEY)
      .send({ dockerfile: riskyDockerfile, threshold: 85 });

    expect(res.status).toBe(200);
    expect(res.body.pass).toBe(false);
    expect(res.body.score).toBeLessThan(85);
    expect(res.body.findings.length).toBeGreaterThan(0);
  });
});