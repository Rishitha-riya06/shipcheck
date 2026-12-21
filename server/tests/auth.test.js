const request = require('supertest');
const bcrypt = require('bcryptjs');

jest.mock('../src/models/User');
const User = require('../src/models/User');
const app = require('../src/app');

const TEST_JWT_SECRET = 'test-jwt-secret-key-for-jest';

beforeAll(() => {
  process.env.JWT_SECRET = TEST_JWT_SECRET;
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Auth routes', () => {
  test('POST /api/auth/register creates a user and returns a JWT', async () => {
    User.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });
    User.create.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      email: 'dev@example.com',
    });

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'dev@example.com', password: 'password123' });

    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toEqual({
      id: '507f1f77bcf86cd799439011',
      email: 'dev@example.com',
    });
    expect(User.create).toHaveBeenCalledTimes(1);
    // Ensure password was hashed before saving
    const createdArg = User.create.mock.calls[0][0];
    expect(createdArg.passwordHash).not.toBe('password123');
  });

  test('POST /api/auth/register rejects duplicate email with generic message', async () => {
    User.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({ _id: '507f1f77bcf86cd799439011' }),
    });

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'dev@example.com', password: 'password123' });

    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Unable to create account with those details');
  });

  test('POST /api/auth/login returns a JWT for valid credentials', async () => {
    const hash = await bcrypt.hash('password123', 4);
    User.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: '507f1f77bcf86cd799439011',
        email: 'dev@example.com',
        passwordHash: hash,
      }),
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'dev@example.com', password: 'password123' });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe('dev@example.com');
  });

  test('POST /api/auth/login rejects wrong password with generic 401', async () => {
    const hash = await bcrypt.hash('password123', 4);
    User.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: '507f1f77bcf86cd799439011',
        email: 'dev@example.com',
        passwordHash: hash,
      }),
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'dev@example.com', password: 'wrongpassword' });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid email or password');
  });

  test('GET /api/projects rejects requests without a token (401)', async () => {
    const res = await request(app).get('/api/projects');
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Authentication required');
  });

  test('GET /api/auth/me rejects requests without a token (401)', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});