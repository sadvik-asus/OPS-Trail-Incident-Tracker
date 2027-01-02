import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import Incident from '../src/models/Incident.js';
import User from '../src/models/User.js';

const ORIGIN = 'http://localhost:5173';
const incidentPayload = (overrides = {}) => ({
  title: 'API latency',
  service: 'Checkout',
  severity: 'High',
  description: 'Elevated latency during checkout.',
  ...overrides,
});

let cookie;
let currentUser;

function api() {
  const withSession = (method) => (path) => request(app)[method](path)
    .set('Host', 'localhost:4000')
    .set('Origin', ORIGIN)
    .set('Cookie', cookie);
  return {
    get: withSession('get'),
    post: withSession('post'),
    patch: withSession('patch'),
    delete: withSession('delete'),
  };
}

describe('incident API', () => {
  beforeEach(async () => {
    currentUser = await User.create({
      email: 'incident-user@example.com',
      passwordHash: 'not-used-by-these-tests',
    });
    cookie = `opstrail_session=${jwt.sign({}, process.env.JWT_SECRET, {
      subject: currentUser._id.toString(),
      expiresIn: '1h',
    })}`;
  });

  it('creates an incident with its initial timeline entry', async () => {
    const response = await api()
      .post('/api/incidents')
      .send(incidentPayload())
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('Open');
    expect(response.body.data.timeline).toHaveLength(1);
    expect(response.body.data.timeline[0].note).toBe('Incident created');
  });

  it('rejects invalid creation input using the standard error shape', async () => {
    const response = await api()
      .post('/api/incidents')
      .send(incidentPayload({ severity: 'Urgent' }))
      .expect(400);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: 400 },
    });
  });

  it('filters incidents and returns pagination metadata', async () => {
    await api().post('/api/incidents').send(incidentPayload()).expect(201);
    await api()
      .post('/api/incidents')
      .send(incidentPayload({
        title: 'Database errors',
        service: 'Storage',
        severity: 'Critical',
      }))
      .expect(201);

    const response = await api()
      .get('/api/incidents')
      .query({ search: 'checkout', severity: 'High', page: 1, limit: 1 })
      .expect(200);

    expect(response.body.data.incidents).toHaveLength(1);
    expect(response.body.data.incidents[0].service).toBe('Checkout');
    expect(response.body.data.pagination).toMatchObject({ page: 1, limit: 1, total: 1, pages: 1 });
  });

  it('exports every incident matching the current filters and protects formula cells', async () => {
    await api().post('/api/incidents').send(incidentPayload({
      title: '=2+2',
      severity: 'Critical',
    })).expect(201);
    await api().post('/api/incidents').send(incidentPayload({
      title: '=HYPERLINK("https://example.test","open")',
      severity: 'Critical',
    })).expect(201);
    await api().post('/api/incidents').send(incidentPayload({
      title: 'Unrelated service',
      service: 'Storage',
      severity: 'Critical',
    })).expect(201);

    const list = await api().get('/api/incidents')
      .query({ search: 'Checkout', status: 'Open', severity: 'Critical', page: 1, limit: 1 })
      .expect(200);
    expect(list.body.data.incidents).toHaveLength(1);
    expect(list.body.data.pagination.total).toBe(2);

    const response = await api().get('/api/incidents/export.csv')
      .query({ search: 'Checkout', status: 'Open', severity: 'Critical', page: 1, limit: 1 })
      .expect(200);
    expect(response.headers['content-type']).toMatch(/text\/csv/);
    expect(response.headers['content-disposition']).toMatch(/incidents\.csv/);
    expect(response.text.split('\r\n').filter(Boolean)).toHaveLength(3);
    expect(response.text).toContain("'=2+2");
    expect(response.text).toContain(`'=HYPERLINK(""https://example.test"",""open"")`);
    expect(response.text).not.toContain('Unrelated service');
  });

  it('enforces status transitions and requires a fix note to resolve', async () => {
    const created = await api()
      .post('/api/incidents')
      .send(incidentPayload())
      .expect(201);
    const id = created.body.data._id;

    await api()
      .patch(`/api/incidents/${id}`)
      .send({ status: 'Resolved', fixNote: 'Fixed the query' })
      .expect(409);

    await api()
      .patch(`/api/incidents/${id}`)
      .send({ status: 'Investigating' })
      .expect(200);

    await api()
      .patch(`/api/incidents/${id}`)
      .send({ status: 'Resolved' })
      .expect(400);

    const resolved = await api()
      .patch(`/api/incidents/${id}`)
      .send({ status: 'Resolved', fixNote: 'Added a database index' })
      .expect(200);

    expect(resolved.body.data.resolvedAt).toBeTruthy();
    expect(resolved.body.data.timeline).toHaveLength(3);

    const reopened = await api()
      .patch(`/api/incidents/${id}`)
      .send({ status: 'Investigating' })
      .expect(200);
    expect(reopened.body.data.resolvedAt).toBeUndefined();
  });

  it('allows admins, but not responders, to delete an incident', async () => {
    const created = await api()
      .post('/api/incidents')
      .send(incidentPayload())
      .expect(201);
    const id = created.body.data._id;

    await api().get(`/api/incidents/${id}`).expect(200);

    const noted = await api()
      .post(`/api/incidents/${id}/timeline`)
      .send({ note: 'On-call engineer acknowledged the incident.' })
      .expect(200);
    expect(noted.body.data.timeline).toHaveLength(2);

    await api().delete(`/api/incidents/${id}`).expect(403);
    await User.updateOne({ _id: currentUser._id }, { $set: { role: 'admin' } });
    await api().delete(`/api/incidents/${id}`).expect(200);
    await api().get(`/api/incidents/${id}`).expect(404);
  });

  it('assigns and unassigns registered users, records timeline changes and filters assigned incidents', async () => {
    const assignedUser = await User.create({
      name: 'Assigned Responder',
      email: 'assigned@example.com',
      passwordHash: 'not-used-by-these-tests',
    });
    const created = await api().post('/api/incidents').send(incidentPayload()).expect(201);
    const secondCreated = await api().post('/api/incidents')
      .send(incidentPayload({ title: 'Checkout retries' }))
      .expect(201);
    const id = created.body.data._id;

    await api().patch(`/api/incidents/${id}/assignment`)
      .send({ assignedTo: assignedUser._id.toString() })
      .expect(200);
    await api().patch(`/api/incidents/${secondCreated.body.data._id}/assignment`)
      .send({ assignedTo: assignedUser._id.toString() })
      .expect(200);
    await api().patch(`/api/incidents/${id}/assignment`)
      .send({ assignedTo: '507f1f77bcf86cd799439011' })
      .expect(400);

    const assignedToMe = await api()
      .get('/api/incidents')
      .query({ assignedToMe: true })
      .expect(200);
    expect(assignedToMe.body.data.incidents).toHaveLength(0);

    const assignedCookie = `opstrail_session=${jwt.sign({}, process.env.JWT_SECRET, {
      subject: assignedUser._id.toString(),
      expiresIn: '1h',
    })}`;
    const assignedRequest = (method, path) => request(app)[method](path)
      .set('Host', 'localhost:4000')
      .set('Origin', ORIGIN)
      .set('Cookie', assignedCookie);
    const filtered = await assignedRequest('get', '/api/incidents')
      .query({
        assignedToMe: 'true',
        search: 'Checkout',
        status: 'Open',
        severity: 'High',
        page: 2,
        limit: 1,
      })
      .expect(200);
    expect(filtered.body.data.incidents).toHaveLength(1);
    expect(filtered.body.data.incidents[0].assignedTo.name).toBe('Assigned Responder');
    expect(filtered.body.data.pagination).toMatchObject({ page: 2, limit: 1, total: 2, pages: 2 });
    expect(filtered.body.data.incidents[0].timeline.at(-1).note).toMatch(/assigned this incident/);

    await assignedRequest('patch', `/api/incidents/${id}/assignment`)
      .send({ assignedTo: null })
      .expect(200);
    const unassigned = await assignedRequest('get', `/api/incidents/${id}`).expect(200);
    expect(unassigned.body.data.assignedTo).toBeUndefined();
    expect(unassigned.body.data.timeline.at(-1).note).toMatch(/unassigned this incident/);
  });

  it('rejects client attempts to set resolvedAt or timeline', async () => {
    const created = await api()
      .post('/api/incidents')
      .send(incidentPayload())
      .expect(201);
    const id = created.body.data._id;

    await api()
      .post('/api/incidents')
      .send(incidentPayload({ resolvedAt: new Date().toISOString() }))
      .expect(400);
    await api()
      .post('/api/incidents')
      .send(incidentPayload({ timeline: [{ note: 'Forged entry' }] }))
      .expect(400);
    await api()
      .patch(`/api/incidents/${id}`)
      .send({ resolvedAt: new Date().toISOString() })
      .expect(400);
    await api()
      .patch(`/api/incidents/${id}`)
      .send({ timeline: [{ note: 'Forged entry' }] })
      .expect(400);

    const unchanged = await api().get(`/api/incidents/${id}`).expect(200);
    expect(unchanged.body.data.resolvedAt).toBeUndefined();
    expect(unchanged.body.data.timeline).toHaveLength(1);
  });

  it('reports dashboard totals and open severity counts', async () => {
    await api().post('/api/incidents').send(incidentPayload()).expect(201);
    await api()
      .post('/api/incidents')
      .send(incidentPayload({ severity: 'Critical' }))
      .expect(201);

    const response = await api().get('/api/incidents/stats').expect(200);

    expect(response.body.data).toMatchObject({
      bySeverity: { High: 1, Critical: 1, Medium: 0, Low: 0 },
      totalResolved: 0,
      totalCreated: 2,
      avgResolutionTime: 0,
    });
  });

  it('reports the average resolution time in seconds', async () => {
    const created = await api()
      .post('/api/incidents')
      .send(incidentPayload())
      .expect(201);
    const id = created.body.data._id;

    await api()
      .patch(`/api/incidents/${id}`)
      .send({ status: 'Investigating' })
      .expect(200);
    await api()
      .patch(`/api/incidents/${id}`)
      .send({ status: 'Resolved', fixNote: 'Applied a fix' })
      .expect(200);

    const createdAt = new Date('2024-01-01T00:00:00.000Z');
    const resolvedAt = new Date('2024-01-01T00:02:00.000Z');
    await Incident.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(id) },
      { $set: { createdAt, resolvedAt } }
    );

    const response = await api().get('/api/incidents/stats').expect(200);
    expect(response.body.data).toMatchObject({
      totalResolved: 1,
      totalCreated: 1,
      avgResolutionTime: 120,
    });
  });
});
