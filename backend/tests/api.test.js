import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { signJwt, requireAdmin, requireLenderCapability, requireBorrowerCapability } from '../src/middleware/auth.js';

describe('ShareShelf Backend API & Middleware', () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('GET /api/health returns ok status', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.service, 'shareshelf-api');
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(res.status, 401);

    const adminRes = await fetch(`${baseUrl}/api/admin/overview`);
    assert.equal(adminRes.status, 401);

    const reqRes = await fetch(`${baseUrl}/api/requests`);
    assert.equal(reqRes.status, 401);
  });

  it('validates registration & login payloads and returns consistent JSON error messages', async () => {
    const badReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', email: 'not-an-email', password: '123', location: 'Oak' }),
    });
    assert.equal(badReg.status, 400);
    const badRegBody = await badReg.json();
    assert.equal(typeof badRegBody.message, 'string');
    assert.equal(badRegBody.message, 'Please provide a valid email address.');
    assert.equal(badRegBody.error, badRegBody.message);

    // Valid payload while DB is disconnected returns clear 503 JSON message
    const validRegNoDb = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test User',
        email: 'test@example.com',
        password: 'password123',
        location: 'Maple Grove',
      }),
    });
    assert.equal(validRegNoDb.status, 503);
    const noDbBody = await validRegNoDb.json();
    assert.equal(typeof noDbBody.message, 'string');
    assert.ok(noDbBody.message.includes('Database is not connected'));

    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: '' }),
    });
    assert.equal(badLogin.status, 400);
    const badLoginBody = await badLogin.json();
    assert.equal(typeof badLoginBody.message, 'string');

    const notFound = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(notFound.status, 404);
    const nfBody = await notFound.json();
    assert.equal(typeof nfBody.message, 'string');
  });

  it('signs JWT tokens and enforces role & accountMode guards', () => {
    const fakeId = { toString: () => '507f1f77bcf86cd799439011' };
    const token = signJwt({ _id: fakeId, role: 'user', email: 'u@test.local' });
    assert.ok(token.split('.').length === 3);

    // requireAdmin blocks non-admins
    let statusCode = 200;
    let nextCalled = false;
    requireAdmin(
      { user: { role: 'user' } },
      { status: (c) => ({ json: () => { statusCode = c; } }) },
      () => { nextCalled = true; }
    );
    assert.equal(statusCode, 403);
    assert.equal(nextCalled, false);

    // requireLenderCapability blocks borrower-only accounts
    statusCode = 200;
    nextCalled = false;
    requireLenderCapability(
      { user: { accountMode: 'borrower' } },
      { status: (c) => ({ json: () => { statusCode = c; } }) },
      () => { nextCalled = true; }
    );
    assert.equal(statusCode, 403);
    assert.equal(nextCalled, false);

    // requireBorrowerCapability blocks lender-only accounts
    statusCode = 200;
    nextCalled = false;
    requireBorrowerCapability(
      { user: { accountMode: 'lender' } },
      { status: (c) => ({ json: () => { statusCode = c; } }) },
      () => { nextCalled = true; }
    );
    assert.equal(statusCode, 403);
    assert.equal(nextCalled, false);

    // 'both' accountMode passes both guards
    let passedLender = false;
    let passedBorrower = false;
    requireLenderCapability({ user: { accountMode: 'both' } }, {}, () => { passedLender = true; });
    requireBorrowerCapability({ user: { accountMode: 'both' } }, {}, () => { passedBorrower = true; });
    assert.equal(passedLender, true);
    assert.equal(passedBorrower, true);
  });
});
