import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDB, disconnectDB } from '../src/config/db';
import { createApp } from '../src/app';
import { seedDatabase } from '../src/scripts/seed';

const app = createApp();
let adminToken = '';
let dispatcherToken = '';
let driverToken = '';

describe('Integration Tests: Auth, Orders, Zones, Suppliers & RBAC', () => {
  beforeAll(async () => {
    await connectDB();
    await seedDatabase();

    const [adminRes, dispRes, drvRes] = await Promise.all([
      request(app).post('/api/auth/login').send({ email: 'admin@reliefgrid.org', password: 'admin123' }),
      request(app).post('/api/auth/login').send({ email: 'dispatch@reliefgrid.org', password: 'dispatch123' }),
      request(app).post('/api/auth/login').send({ email: 'driver@reliefgrid.org', password: 'driver123' }),
    ]);

    adminToken = adminRes.body.data.token;
    dispatcherToken = dispRes.body.data.token;
    driverToken = drvRes.body.data.token;
  });

  afterAll(async () => {
    await disconnectDB();
  });

  describe('Auth Endpoints', () => {
    it('rejects invalid credentials with 401', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@reliefgrid.org', password: 'wrongpassword' });
      expect(res.status).toBe(401);
    });

    it('rejects unknown fields on login with 400', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@reliefgrid.org', password: 'admin123', extra: true });
      expect(res.status).toBe(400);
    });

    it('returns authenticated user profile on /api/auth/me', async () => {
      const unauth = await request(app).get('/api/auth/me');
      expect(unauth.status).toBe(401);

      const auth = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(auth.status).toBe(200);
      expect(auth.body.data.role).toBe('admin');
    });
  });

  describe('Supplier Endpoints', () => {
    it('lists seeded suppliers and supports 2dsphere nearby queries', async () => {
      const listRes = await request(app).get('/api/suppliers?limit=5');
      expect(listRes.status).toBe(200);
      expect(listRes.body.pagination.total).toBe(12);

      const nearRes = await request(app).get('/api/suppliers/nearby?lng=77.674&lat=12.9312&radiusKm=15');
      expect(nearRes.status).toBe(200);
      expect(nearRes.body.data.length).toBeGreaterThan(0);
    });

    it('rejects invalid nearby query params with 400', async () => {
      const res = await request(app).get('/api/suppliers/nearby?lng=invalid&lat=12.9');
      expect(res.status).toBe(400);
    });
  });

  describe('Zones Endpoints', () => {
    it('blocks unauthenticated zone creation (401) and allows dispatcher (201)', async () => {
      const zonePayload = {
        name: 'Test Koramangala Flood',
        type: 'flood',
        polygon: {
          type: 'Polygon',
          coordinates: [
            [
              [77.62, 12.93],
              [77.63, 12.93],
              [77.63, 12.94],
              [77.62, 12.94],
              [77.62, 12.93],
            ],
          ],
        },
        severity: 4,
        source: 'manual',
        description: 'Integration test flood polygon',
      };

      const unauth = await request(app).post('/api/zones').send(zonePayload);
      expect(unauth.status).toBe(401);

      const badBody = await request(app)
        .post('/api/zones')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ ...zonePayload, unknownField: 'nope' });
      expect(badBody.status).toBe(400);

      const ok = await request(app)
        .post('/api/zones')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send(zonePayload);
      expect(ok.status).toBe(201);
      expect(ok.body.data.name).toBe('Test Koramangala Flood');
    });
  });

  describe('Orders & RBAC Endpoints', () => {
    it('validates ObjectId params and enforces role permissions on approve/reject/deliver', async () => {
      const badId = await request(app).get('/api/orders/not-valid-id');
      expect(badId.status).toBe(400);

      const listRes = await request(app).get('/api/orders');
      expect(listRes.status).toBe(200);
      const proposed = listRes.body.data.find((o: { status: string }) => o.status === 'proposed');
      const inTransit = listRes.body.data.find((o: { status: string }) => o.status === 'in_transit');

      // Driver cannot approve orders (403)
      const driverApprove = await request(app)
        .post(`/api/orders/${proposed._id}/approve`)
        .set('Authorization', `Bearer ${driverToken}`)
        .send({ approvedBy: 'Driver' });
      expect(driverApprove.status).toBe(403);

      // Dispatcher can approve or reject
      const rejectRes = await request(app)
        .post(`/api/orders/${proposed._id}/reject`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ reason: 'Route hazard too high' });
      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.data.status).toBe('rejected');

      // Driver can confirm delivery with proof
      const deliverRes = await request(app)
        .post(`/api/orders/${inTransit._id}/deliver`)
        .set('Authorization', `Bearer ${driverToken}`)
        .send({ recipientName: 'Shelter Officer', notes: 'Handed over intact' });
      expect(deliverRes.status).toBe(200);
      expect(deliverRes.body.data.status).toBe('delivered');
      expect(deliverRes.body.data.deliveryProof.recipientName).toBe('Shelter Officer');
    });
  });
});

