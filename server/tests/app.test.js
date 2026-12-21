import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { SignJWT } from 'jose';
import { Document } from '../models/Document.js';
import { User } from '../models/User.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import app from '../app.js';

const server = createServer(app);
let baseUrl;
const testUserId = 'f09d1e5a-bb73-42f0-a8e8-115f169dd6c1';
const testEncoder = new TextEncoder();

async function authHeaders() {
  const token = await new SignJWT({ email: 'student@example.test' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(testUserId)
    .setIssuer('doclarity-local-auth')
    .setAudience('doclarity-client')
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(testEncoder.encode('dev-change-this-secret'));
  return { Authorization: `Bearer ${token}` };
}

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await disconnectDatabase();
});

test('health endpoint reports the API is ready', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);
});

test('document API rejects unauthenticated requests before database access', async () => {
  const requests = [
    ['/api/documents', { method: 'GET' }],
    ['/api/analyze/507f1f77bcf86cd799439011', { method: 'GET' }],
    ['/api/upload', { method: 'POST' }],
    ['/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'hello' }) }],
    ['/api/compare', { method: 'POST' }]
  ];
  for (const [route, options] of requests) {
    const response = await fetch(`${baseUrl}${route}`, options);
    assert.equal(response.status, 401, `${route} should require a valid bearer token`);
  }
});

test('signup rejects malformed input before database access', async () => {
  const response = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email', password: 'short' })
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /valid email/i);
});

test('document history query is scoped to the authenticated owner', async () => {
  const originalFind = Document.find;
  let receivedOwnerId;
  const saved = new Document({
    _id: '507f1f77bcf86cd799439011', ownerId: testUserId,
    originalName: 'agreement.pdf', documentType: 'lease', mimeType: 'application/pdf',
    fileKey: 'f09d1e5a-bb73-42f0-a8e8-115f169dd6c1.pdf', fileSize: 120, status: 'completed',
    analysis: { summary: { overallRiskLevel: 'medium' } }
  });
  Document.find = (filter) => {
    receivedOwnerId = filter.ownerId;
    return { sort() { return this; }, limit: async () => [saved] };
  };
  try {
    const response = await fetch(`${baseUrl}/api/documents`, { headers: await authHeaders() });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(receivedOwnerId, testUserId);
    assert.equal(body.documents.length, 1);
    assert.equal(body.documents[0].riskLevel, 'medium');
    assert.equal('analysis' in body.documents[0], false, 'history list should not include full reports');
  } finally {
    Document.find = originalFind;
  }
});

test('a document owned by another user is returned as not found', async () => {
  const originalFindOne = Document.findOne;
  let receivedFilter;
  Document.findOne = (filter) => {
    receivedFilter = filter;
    return Promise.resolve(null);
  };
  try {
    const response = await fetch(`${baseUrl}/api/documents/507f1f77bcf86cd799439011`, { headers: await authHeaders() });
    assert.equal(response.status, 404);
    assert.equal(receivedFilter.ownerId, testUserId);
  } finally {
    Document.findOne = originalFindOne;
  }
});

test('user schema accepts the existing UUID identity format', async () => {
  const user = new User({
    _id: 'f09d1e5a-bb73-42f0-a8e8-115f169dd6c1',
    email: 'student@example.test',
    name: 'Student',
    passwordHash: 'salt:hash'
  });
  await user.validate();
  assert.equal(String(user._id), 'f09d1e5a-bb73-42f0-a8e8-115f169dd6c1');
});

test('document schema requires owner, file reference and valid status', async () => {
  await assert.rejects(new Document({ originalName: 'missing-owner.pdf' }).validate(), (error) => {
    assert.ok(error.errors.ownerId);
    assert.ok(error.errors.fileKey);
    assert.ok(error.errors.mimeType);
    return true;
  });
  const document = new Document({
    ownerId: 'f09d1e5a-bb73-42f0-a8e8-115f169dd6c1',
    originalName: 'agreement.pdf', mimeType: 'application/pdf',
    fileKey: 'f09d1e5a-bb73-42f0-a8e8-115f169dd6c1.pdf', fileSize: 100, status: 'processing'
  });
  await document.validate();
  await assert.rejects(new Document({
    ownerId: 'f09d1e5a-bb73-42f0-a8e8-115f169dd6c1',
    originalName: 'agreement.pdf', mimeType: 'application/pdf',
    fileKey: 'f09d1e5a-bb73-42f0-a8e8-115f169dd6c1.pdf', fileSize: 100, status: 'unknown'
  }).validate(), /status/);
});

test('database connection refuses an absent URI without starting a listener', async () => {
  await assert.rejects(connectDatabase(''), /MONGODB_URI is required/);
});
