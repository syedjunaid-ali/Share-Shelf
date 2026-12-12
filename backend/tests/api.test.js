import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { signJwt, requireAdmin, requireLenderCapability, requireBorrowerCapability } from '../src/middleware/auth.js';
import { fileToDataUrl } from '../src/middleware/upload.js';
import { User } from '../src/models/User.js';
import { handler as netlifyHandler } from '../../netlify/functions/api.mjs';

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

  it('converts uploaded memory files to data URLs and rejects unauthenticated uploads', async () => {
    const dataUrl = fileToDataUrl({
      mimetype: 'image/png',
      buffer: Buffer.from('shareshelf-img'),
    });
    assert.equal(dataUrl, `data:image/png;base64,${Buffer.from('shareshelf-img').toString('base64')}`);
    assert.equal(fileToDataUrl(null), '');

    const uploadRes = await fetch(`${baseUrl}/api/uploads`, { method: 'POST' });
    assert.equal(uploadRes.status, 401);
  });

  it('handles Netlify Functions events for /api/* and /.netlify/functions/api/* paths', async () => {
    const healthRes = await netlifyHandler(
      {
        httpMethod: 'GET',
        path: '/api/health',
        rawUrl: 'https://shareshelf.netlify.app/api/health',
        headers: {},
        queryStringParameters: {},
        body: null,
        isBase64Encoded: false,
      },
      {}
    );
    assert.equal(healthRes.statusCode, 200);
    const healthBody = JSON.parse(healthRes.body);
    assert.equal(healthBody.ok, true);
    assert.equal(healthBody.platform, 'netlify-functions');

    const fnPrefixRes = await netlifyHandler(
      {
        httpMethod: 'GET',
        path: '/.netlify/functions/api/health',
        rawUrl: 'https://shareshelf.netlify.app/.netlify/functions/api/health',
        headers: {},
        queryStringParameters: {},
        body: null,
        isBase64Encoded: false,
      },
      {}
    );
    assert.equal(fnPrefixRes.statusCode, 200);
    const fnBody = JSON.parse(fnPrefixRes.body);
    assert.equal(fnBody.ok, true);

    const regPayload = JSON.stringify({ name: 'Test', email: 'bad', password: '123', location: 'Oak' });
    const regRes = await netlifyHandler(
      {
        httpMethod: 'POST',
        path: '/api/auth/register',
        rawUrl: 'https://shareshelf.netlify.app/api/auth/register',
        headers: {
          'content-type': 'application/json',
          'content-length': String(Buffer.byteLength(regPayload)),
        },
        queryStringParameters: {},
        body: regPayload,
        isBase64Encoded: false,
      },
      {}
    );
    assert.equal(regRes.statusCode, 400);
    const regBody = JSON.parse(regRes.body);
    assert.equal(regBody.message, 'Please provide a valid email address.');

    // Verify multipart/form-data upload through serverless-http
    const token = signJwt({
      _id: { toString: () => '507f1f77bcf86cd799439011' },
      role: 'user',
      email: 'u@test.local',
    });
    const boundary = '----ShareShelfBoundary7MA4YWxkTrZu0gW';
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const multipartBody = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="sample.png"\r\nContent-Type: image/png\r\n\r\n`
      ),
      pngBytes,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);

    const originalFindById = User.findById;
    User.findById = async () => ({
      _id: '507f1f77bcf86cd799439011',
      role: 'user',
      accountMode: 'both',
      isSuspended: false,
    });
    try {
      const uploadFnRes = await netlifyHandler(
        {
          httpMethod: 'POST',
          path: '/api/uploads',
          rawUrl: 'https://shareshelf.netlify.app/api/uploads',
          headers: {
            authorization: `Bearer ${token}`,
            'content-type': `multipart/form-data; boundary=${boundary}`,
            'content-length': String(multipartBody.length),
          },
          queryStringParameters: {},
          body: multipartBody.toString('base64'),
          isBase64Encoded: true,
        },
        {}
      );
      assert.equal(uploadFnRes.statusCode, 201);
      const uploadFnBody = JSON.parse(uploadFnRes.body);
      assert.ok(uploadFnBody.url.startsWith('data:image/png;base64,'));
    } finally {
      User.findById = originalFindById;
    }
  });
});
