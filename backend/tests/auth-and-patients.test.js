import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { Patient } from '../src/models/Patient.js';
import { Facility } from '../src/models/Facility.js';
import { ROLES } from '../src/models/roles.js';
import { hashPassword } from '../src/utils/password.js';
import { signAccessToken } from '../src/utils/tokens.js';

async function buildApp() {
  return createApp({
    authLimiters: {
      loginLimiter: (_req, _res, next) => next(),
      registerLimiter: (_req, _res, next) => next(),
      refreshLimiter: (_req, _res, next) => next(),
      uploadLimiter: (_req, _res, next) => next(),
      aiLimiter: (_req, _res, next) => next(),
    },
  });
}

async function makeUser(overrides = {}) {
  return User.create({
    email: overrides.email || `user-${Date.now()}-${Math.random()}@example.com`,
    phone: '9999999999',
    fullName: overrides.fullName || 'Test User',
    hashedPassword: await hashPassword('password123'),
    role: overrides.role || ROLES.PATIENT,
    facilityId: overrides.facilityId || null,
    isActive: true,
  });
}

function authHeader(user) {
  return `Bearer ${signAccessToken(user)}`;
}

describe('POST /api/v1/auth/register — privilege escalation fix', () => {
  it('ignores a client-supplied role and always creates a PATIENT', async () => {
    const app = await buildApp();
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'attacker@example.com',
      phone: '9876543210',
      fullName: 'Attacker',
      password: 'password123',
      role: 'ADMIN', // attempted escalation
    });

    expect(res.status).toBe(201);
    expect(res.body.role).toBe('PATIENT');

    const stored = await User.findOne({ email: 'attacker@example.com' });
    expect(stored.role).toBe('PATIENT');
  });
});

describe('POST /api/v1/users — FACILITY_ADMIN role-grant restriction', () => {
  it('blocks a FACILITY_ADMIN from creating an ADMIN account', async () => {
    const app = await buildApp();
    const facility = await Facility.create({ name: 'Test PHC', facilityType: 'PHC', code: 'T1' });
    const facilityAdmin = await makeUser({ role: ROLES.FACILITY_ADMIN, facilityId: facility._id });

    const res = await request(app)
      .post('/api/v1/users')
      .set('Authorization', authHeader(facilityAdmin))
      .send({
        email: 'newadmin@example.com',
        phone: '9876500000',
        fullName: 'Sneaky Admin',
        password: 'password123',
        role: 'ADMIN',
        facilityId: facility._id.toString(),
      });

    expect(res.status).toBe(403);
    const created = await User.findOne({ email: 'newadmin@example.com' });
    expect(created).toBeNull();
  });

  it('allows a FACILITY_ADMIN to create a DOCTOR at their own facility', async () => {
    const app = await buildApp();
    const facility = await Facility.create({ name: 'Test PHC 2', facilityType: 'PHC', code: 'T2' });
    const facilityAdmin = await makeUser({ role: ROLES.FACILITY_ADMIN, facilityId: facility._id });

    const res = await request(app)
      .post('/api/v1/users')
      .set('Authorization', authHeader(facilityAdmin))
      .send({
        email: 'newdoc@example.com',
        phone: '9876500001',
        fullName: 'New Doctor',
        password: 'password123',
        role: 'DOCTOR',
        facilityId: facility._id.toString(),
      });

    expect(res.status).toBe(201);
    expect(res.body.role).toBe('DOCTOR');
  });
});

describe('GET /api/v1/patients/:id — IDOR protection', () => {
  it('blocks a patient from accessing another patient record by changing the id', async () => {
    const app = await buildApp();
    const facility = await Facility.create({ name: 'Test PHC 3', facilityType: 'PHC', code: 'T3' });

    const userA = await makeUser({ role: ROLES.PATIENT });
    const userB = await makeUser({ role: ROLES.PATIENT });
    const patientB = await Patient.create({ userId: userB._id, homeFacilityId: facility._id, fullName: 'Patient B' });

    const res = await request(app)
      .get(`/api/v1/patients/${patientB._id}`)
      .set('Authorization', authHeader(userA));

    expect(res.status).toBe(403);
  });

  it('allows a patient to access their own record', async () => {
    const app = await buildApp();
    const facility = await Facility.create({ name: 'Test PHC 4', facilityType: 'PHC', code: 'T4' });
    const user = await makeUser({ role: ROLES.PATIENT });
    const patient = await Patient.create({ userId: user._id, homeFacilityId: facility._id, fullName: 'Self Patient' });

    const res = await request(app)
      .get(`/api/v1/patients/${patient._id}`)
      .set('Authorization', authHeader(user));

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(patient._id.toString());
  });

  it('blocks a doctor from a different facility from accessing the patient', async () => {
    const app = await buildApp();
    const facilityA = await Facility.create({ name: 'Facility A', facilityType: 'PHC', code: 'FA' });
    const facilityB = await Facility.create({ name: 'Facility B', facilityType: 'PHC', code: 'FB' });
    const doctorB = await makeUser({ role: ROLES.DOCTOR, facilityId: facilityB._id });
    const patientA = await Patient.create({ homeFacilityId: facilityA._id, fullName: 'Facility A Patient' });

    const res = await request(app)
      .get(`/api/v1/patients/${patientA._id}`)
      .set('Authorization', authHeader(doctorB));

    expect(res.status).toBe(403);
  });
});

describe('POST /api/v1/auth/login + refresh rotation', () => {
  it('logs in and rotates refresh tokens, rejecting reuse of an old one', async () => {
    const app = await buildApp();
    await request(app).post('/api/v1/auth/register').send({
      email: 'flow@example.com',
      phone: '9998887777',
      fullName: 'Flow User',
      password: 'password123',
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'flow@example.com',
      password: 'password123',
    });
    expect(loginRes.status).toBe(200);
    const firstRefreshToken = loginRes.body.refresh_token;

    const refreshRes = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: firstRefreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.refresh_token).not.toBe(firstRefreshToken);

    // Reusing the now-rotated-out token must fail.
    const reuseRes = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: firstRefreshToken });
    expect(reuseRes.status).toBe(401);
  });
});
