import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { resetAuthRateLimits } from '../src/routes/authRoutes.js';

const ORIGIN = 'http://localhost:5173';
const credentials = {
  name: 'Taylor Ops',
  email: 'person@example.com',
  password: 'a-secure-password',
  role: 'admin',
};

afterEach(async () => {
  await resetAuthRateLimits();
});

function authRequest() {
  const withOrigin = (method) => (path) => request(app)[method](path)
    .set('Host', 'localhost:4000')
    .set('Origin', ORIGIN);
  return {
    get: withOrigin('get'),
    post: withOrigin('post'),
  };
}

function cookieFrom(response) {
  return response.headers['set-cookie'][0].split(';')[0];
}

describe('authentication API', () => {
  it('creates a bcrypt-backed account and returns an expiring httpOnly session cookie', async () => {
    const response = await authRequest()
      .post('/api/auth/signup')
      .send(credentials)
      .expect(201);

    expect(response.body).toMatchObject({
      success: true,
      data: { name: credentials.name, email: credentials.email, role: 'responder' },
    });
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');

    const user = await User.findOne({ email: credentials.email }).select('+passwordHash');
    expect(user.passwordHash).not.toBe(credentials.password);
    expect(await bcrypt.compare(credentials.password, user.passwordHash)).toBe(true);

    const sessionCookie = response.headers['set-cookie'][0];
    expect(sessionCookie).toMatch(/HttpOnly/i);
    expect(sessionCookie).toMatch(/SameSite=Lax/i);
    expect(sessionCookie).toMatch(/Max-Age=3600/i);
    expect(sessionCookie).not.toMatch(/Secure/i);

    const token = cookieFrom(response).split('=')[1];
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    expect(payload.exp - payload.iat).toBe(3600);

    const current = await authRequest()
      .get('/api/auth/me')
      .set('Cookie', cookieFrom(response))
      .expect(200);
    expect(current.body.data).toMatchObject({
      name: credentials.name,
      email: credentials.email,
      createdAt: expect.any(String),
    });
    expect(JSON.stringify(current.body)).not.toContain('passwordHash');
  });

  it('requires a non-empty name when signing up', async () => {
    for (const invalidName of [undefined, '', '   ']) {
      const { name, ...withoutName } = credentials;
      const response = await authRequest()
        .post('/api/auth/signup')
        .send({ ...withoutName, ...(invalidName === undefined ? {} : { name: invalidName }) })
        .expect(400);
      expect(response.body.error.message).toMatch(/Name is required/);
    }

    expect(await User.countDocuments()).toBe(0);
  });

  it('normalizes email and rejects duplicate accounts', async () => {
    await authRequest()
      .post('/api/auth/signup')
      .send(credentials)
      .expect(201);

    const duplicate = await authRequest()
      .post('/api/auth/signup')
      .send({ ...credentials, email: ' PERSON@example.com ' })
      .expect(409);
    expect(duplicate.body.success).toBe(false);
  });

  it('signs in with valid credentials and rejects invalid credentials', async () => {
    await User.create({
      email: credentials.email,
      passwordHash: await bcrypt.hash(credentials.password, 12),
    });

    await authRequest()
      .post('/api/auth/signin')
      .send({ ...credentials, password: 'wrong-password' })
      .expect(401);

    const originalNodeEnv = process.env.NODE_ENV;
    let signedIn;
    try {
      process.env.NODE_ENV = 'production';
      signedIn = await authRequest()
        .post('/api/auth/signin')
        .send(credentials)
        .expect(200);
    } finally {
      process.env.NODE_ENV = originalNodeEnv;
    }
    expect(signedIn.body.data).toMatchObject({
      name: credentials.email,
      email: credentials.email,
    });
    expect(signedIn.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
    expect(signedIn.headers['set-cookie'][0]).toMatch(/Secure/i);
    expect(JSON.stringify(signedIn.body)).not.toContain('passwordHash');

    const current = await authRequest()
      .get('/api/auth/me')
      .set('Cookie', cookieFrom(signedIn))
      .expect(200);
    expect(current.body.data.name).toBe(credentials.email);
    expect(JSON.stringify(current.body)).not.toContain('passwordHash');
  });

  it('clears the session cookie on signout', async () => {
    const signedOut = await authRequest()
      .post('/api/auth/signout')
      .set('Cookie', 'opstrail_session=existing-session')
      .expect(200);
    expect(signedOut.headers['set-cookie'][0]).toMatch(/opstrail_session=;/);
    expect(signedOut.headers['set-cookie'][0]).toMatch(/Expires=Thu, 01 Jan 1970/i);
  });

  it('allows the configured client origin through a rewritten Host and rejects other origins', async () => {
    await request(app).get('/api/incidents').expect(401);

    await authRequest()
      .post('/api/auth/signout')
      .expect(200);

    const crossOrigin = await request(app)
      .post('/api/auth/signup')
      .set('Origin', 'https://attacker.example')
      .set('Host', 'localhost:4000')
      .send(credentials)
      .expect(403);
    expect(crossOrigin.body.error.message).toMatch(/Cross-origin/);

    await request(app)
      .post('/api/auth/signup')
      .set('Host', 'localhost:4000')
      .send(credentials)
      .expect(403);

    expect(await User.countDocuments()).toBe(0);
  });

  it('rejects JWTs with unsupported algorithms or malformed user IDs', async () => {
    const malformedSubject = jwt.sign({}, process.env.JWT_SECRET, {
      subject: 'not-an-object-id',
      expiresIn: '1h',
    });
    await authRequest()
      .get('/api/auth/me')
      .set('Cookie', `opstrail_session=${malformedSubject}`)
      .expect(401);

    const unsupportedAlgorithm = jwt.sign({}, process.env.JWT_SECRET, {
      subject: '507f1f77bcf86cd799439011',
      algorithm: 'HS384',
      expiresIn: '1h',
    });
    await authRequest()
      .get('/api/auth/me')
      .set('Cookie', `opstrail_session=${unsupportedAlgorithm}`)
      .expect(401);
  });

  it('rate limits signup and signin attempts', async () => {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const response = await authRequest()
        .post('/api/auth/signup')
        .send({
          name: 'Rate Limited User',
          email: `signup-${attempt}@example.com`,
          password: credentials.password,
        });
      expect(response.status).toBe(attempt < 5 ? 201 : 429);
    }

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const response = await authRequest()
        .post('/api/auth/signin')
        .send({ email: 'missing@example.com', password: credentials.password });
      expect(response.status).toBe(attempt < 5 ? 401 : 429);
    }
  });
});
