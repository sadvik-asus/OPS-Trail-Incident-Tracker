import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import GuestSession from '../src/models/GuestSession.js';
import Incident from '../src/models/Incident.js';
import User from '../src/models/User.js';
import { resetAuthRateLimits } from '../src/routes/authRoutes.js';

const ORIGIN = 'http://localhost:5173';

afterEach(async () => {
  await resetAuthRateLimits();
});

function originRequest(method, path, cookie) {
  const req = request(app)[method](path)
    .set('Host', 'localhost:4000')
    .set('Origin', ORIGIN);
  if (cookie) req.set('Cookie', cookie);
  return req;
}

function cookieFrom(response) {
  return response.headers['set-cookie']
    .find((cookie) => cookie.startsWith('opstrail_guest='))
    .split(';')[0];
}

async function createGuest() {
  const response = await originRequest('post', '/api/auth/guest')
    .expect(201);
  return { response, cookie: cookieFrom(response) };
}

async function createRealUserCookie() {
  const user = await User.create({
    email: 'real-user@example.com',
    passwordHash: 'not-used-by-these-tests',
  });
  return `opstrail_session=${jwt.sign({}, process.env.JWT_SECRET, {
    subject: user._id.toString(),
    expiresIn: '1h',
  })}`;
}

const realIncident = {
  title: 'Production-only incident',
  service: 'Production API',
  severity: 'Critical',
  description: 'This incident must never appear in a guest session.',
};

describe('guest demo API', () => {
  it('creates a short-lived guest cookie and reports a guest current-user session', async () => {
    const { response, cookie } = await createGuest();
    const setCookie = response.headers['set-cookie']
      .find((value) => value.startsWith('opstrail_guest='));

    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toMatch(/Max-Age=1800/i);
    expect(response.body.data).toMatchObject({ type: 'guest', name: 'Guest' });
    expect(new Date(response.body.data.expiresAt).getTime()).toBeGreaterThan(Date.now());

    const current = await originRequest('get', '/api/auth/me', cookie).expect(200);
    expect(current.body.data).toMatchObject({ type: 'guest', name: 'Guest' });
    expect(JSON.stringify(current.body)).not.toContain('passwordHash');

    const payload = jwt.verify(cookie.split('=')[1], process.env.JWT_SECRET);
    expect(payload.exp - payload.iat).toBe(1800);
    expect(await Incident.countDocuments({ guestOwner: payload.sub })).toBe(3);
  });

  it('isolates guests from one another and real users across all incident operations', async () => {
    const guestOne = await createGuest();
    const guestTwo = await createGuest();
    const realCookie = await createRealUserCookie();

    const userList = await originRequest('get', '/api/users', realCookie).expect(200);
    expect(userList.body.data[0]).toMatchObject({
      id: expect.any(String),
      name: 'real-user@example.com',
    });
    expect(Object.keys(userList.body.data[0]).sort()).toEqual(['id', 'name']);

    const guestUsers = await originRequest('get', '/api/users', guestOne.cookie).expect(403);
    expect(guestUsers.body.error.message).toMatch(/Guest sessions/);
    await originRequest('patch', '/api/incidents/507f1f77bcf86cd799439011/assignment', guestOne.cookie)
      .send({ assignedTo: null })
      .expect(403);
    await originRequest('delete', '/api/incidents/507f1f77bcf86cd799439011', guestOne.cookie)
      .expect(403);

    const guestOneList = await originRequest('get', '/api/incidents', guestOne.cookie)
      .expect(200);
    const guestOneIncident = guestOneList.body.data.incidents[0];
    expect(guestOneList.body.data.pagination.total).toBe(3);

    const guestTwoList = await originRequest('get', '/api/incidents', guestTwo.cookie)
      .expect(200);
    expect(guestTwoList.body.data.pagination.total).toBe(3);
    expect(guestTwoList.body.data.incidents.map(({ _id }) => _id))
      .not.toContain(guestOneIncident._id);

    await originRequest('get', `/api/incidents/${guestOneIncident._id}`, guestTwo.cookie)
      .expect(404);
    await originRequest('patch', `/api/incidents/${guestOneIncident._id}`, guestTwo.cookie)
      .send({ title: 'Unauthorized edit' })
      .expect(404);
    await originRequest('post', `/api/incidents/${guestOneIncident._id}/timeline`, guestTwo.cookie)
      .send({ note: 'Unauthorized note' })
      .expect(404);

    const realCreated = await originRequest('post', '/api/incidents', realCookie)
      .send(realIncident)
      .expect(201);
    expect(realCreated.body.data.guestOwner).toBeUndefined();

    const guestExport = await originRequest('get', '/api/incidents/export.csv', guestOne.cookie)
      .expect(200);
    const realExport = await originRequest('get', '/api/incidents/export.csv', realCookie)
      .expect(200);
    expect(guestExport.text).toContain(guestOneIncident.title);
    expect(guestExport.text).not.toContain(realIncident.title);
    expect(realExport.text).toContain(realIncident.title);
    expect(realExport.text).not.toContain(guestOneIncident.title);

    const realList = await originRequest('get', '/api/incidents', realCookie).expect(200);
    expect(realList.body.data.pagination.total).toBe(1);
    expect(realList.body.data.incidents[0].title).toBe(realIncident.title);
    await originRequest('get', `/api/incidents/${guestOneIncident._id}`, realCookie)
      .expect(404);
    await originRequest('get', `/api/incidents/${realCreated.body.data._id}`, guestOne.cookie)
      .expect(404);
    const realStats = await originRequest('get', '/api/incidents/stats', realCookie)
      .expect(200);
    expect(realStats.body.data.totalCreated).toBe(1);

    const guestCreated = await originRequest('post', '/api/incidents', guestOne.cookie)
      .send({ ...realIncident, title: 'Guest-owned incident', guestOwner: guestTwoList.body.data.incidents[0].guestOwner })
      .expect(201);
    expect(guestCreated.body.data.guestOwner).toBeDefined();
    expect(guestCreated.body.data.guestOwner).not.toBe(guestTwoList.body.data.incidents[0].guestOwner);

    await originRequest('patch', `/api/incidents/${guestOneIncident._id}`, guestOne.cookie)
      .send({ title: 'Guest updated incident' })
      .expect(200);
    await originRequest('post', `/api/incidents/${guestOneIncident._id}/timeline`, guestOne.cookie)
      .send({ note: 'Guest-only timeline entry' })
      .expect(200);
    await originRequest('delete', `/api/incidents/${guestOneIncident._id}`, guestOne.cookie)
      .expect(403);

    const guestStats = await originRequest('get', '/api/incidents/stats', guestOne.cookie)
      .expect(200);
    expect(guestStats.body.data.totalCreated).toBe(4);
    expect(await Incident.countDocuments({ title: realIncident.title })).toBe(1);
  });

  it('rejects expired sessions immediately and has TTL indexes for guest cleanup', async () => {
    const { cookie } = await createGuest();
    const guestId = jwt.verify(cookie.split('=')[1], process.env.JWT_SECRET).sub;
    await GuestSession.updateOne(
      { _id: guestId },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );

    await originRequest('get', '/api/incidents', cookie).expect(401);
    expect(GuestSession.schema.indexes().some(([, options]) => options.expireAfterSeconds === 0))
      .toBe(true);
    expect(Incident.schema.indexes().some(([fields, options]) =>
      fields.guestExpiresAt === 1 && options.expireAfterSeconds === 0
    )).toBe(true);
  });

  it('revokes a guest session and removes its demo incidents when exiting', async () => {
    const { cookie } = await createGuest();
    const guestId = jwt.verify(cookie.split('=')[1], process.env.JWT_SECRET).sub;

    await originRequest('post', '/api/auth/signout', cookie).expect(200);
    await originRequest('get', '/api/incidents', cookie).expect(401);
    expect(await GuestSession.exists({ _id: guestId })).toBeNull();
    expect(await Incident.countDocuments({ guestOwner: guestId })).toBe(0);
  });

  it('rate limits guest session creation', async () => {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const response = await originRequest('post', '/api/auth/guest');
      expect(response.status).toBe(attempt < 5 ? 201 : 429);
    }
  });
});
