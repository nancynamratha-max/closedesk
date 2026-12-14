import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'closedesk-test-'));
process.env.DATA_DIR = tempDir;
process.env.NODE_ENV = 'test';
process.env.COOKIE_SECURE = 'false';

const { createApp } = await import('../dist/server/index.js');
const { db } = await import('../dist/server/db.js');

let server;
let baseUrl;
let authCookie = '';
let createdProposalId = '';
let createdSlug = '';

function parseMcpResponse(text, contentType) {
  if (contentType && contentType.includes('text/event-stream')) {
    const dataLine = text
      .split('\n')
      .find((line) => line.startsWith('data: '));
    assert.ok(dataLine, `Expected SSE data line in response: ${text}`);
    return JSON.parse(dataLine.slice(6));
  }
  return JSON.parse(text);
}

before(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('CloseDesk End-to-End Integration', () => {
  it('serves built SPA and reports zero AI in /api/health', async () => {
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /CloseDesk/);

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');
    assert.equal(health.aiInside, false);
    assert.equal(health.mcpEnabled, true);
  });

  it('authenticates demo account and lists seeded proposals', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'demo@closedesk.app',
        password: 'VolopayDemo2026!',
      }),
    });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie');
    assert.ok(setCookie);
    authCookie = setCookie.split(';')[0];

    const listRes = await fetch(`${baseUrl}/api/proposals`, {
      headers: { Cookie: authCookie },
    });
    assert.equal(listRes.status, 200);
    const data = await listRes.json();
    assert.ok(data.proposals.length >= 2);
  });

  it('lists MCP tools and creates a proposal via /mcp Streamable HTTP', async () => {
    const mcpEndpoint = `${baseUrl}/mcp?token=cd_demo_volopay_2026`;

    const listToolsRes = await fetch(mcpEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: {},
      }),
    });
    assert.equal(listToolsRes.status, 200);
    const listRpc = parseMcpResponse(
      await listToolsRes.text(),
      listToolsRes.headers.get('content-type')
    );
    const toolNames = listRpc.result.tools.map((t) => t.name);
    assert.deepEqual(
      toolNames.sort(),
      ['create_proposal', 'get_proposal', 'list_proposals', 'publish_proposal', 'update_proposal']
    );

    const callRes = await fetch(mcpEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'create_proposal',
          arguments: {
            title: 'API Docs Revamp for Meridian Pay',
            summary: 'Complete developer portal and interactive OpenAPI spec.',
            clientName: 'Priya Nair',
            clientCompany: 'Meridian Pay',
            clientEmail: 'priya@meridianpay.com',
            currency: 'USD',
            discountPercent: 10,
            taxRate: 0,
            deliverables: [
              {
                title: 'OpenAPI 3.1 Spec Audit',
                description: 'Standardize all 40 endpoints.',
                timeline: 'Week 1',
              },
            ],
            lineItems: [
              {
                name: 'Docs Portal Build',
                description: 'Interactive endpoint explorer.',
                quantity: 1,
                unitPrice: 2000,
              },
              {
                name: 'SDK Guides (Optional)',
                description: 'Node & Python quickstarts.',
                quantity: 1,
                unitPrice: 500,
                optional: true,
              },
            ],
          },
        },
      }),
    });

    assert.equal(callRes.status, 200);
    const callRpc = parseMcpResponse(
      await callRes.text(),
      callRes.headers.get('content-type')
    );
    const textContent = callRpc.result.content[0].text;
    assert.match(textContent, /API Docs Revamp for Meridian Pay/);

    // Verify in REST API
    const proposalsRes = await fetch(`${baseUrl}/api/proposals`, {
      headers: { Cookie: authCookie },
    });
    const { proposals } = await proposalsRes.json();
    const found = proposals.find((p) => p.title === 'API Docs Revamp for Meridian Pay');
    assert.ok(found);
    assert.equal(found.createdVia, 'mcp');
    assert.equal(found.status, 'draft');
    assert.equal(found.totals.total, 1800); // 2000 - 10%
    createdProposalId = found.id;
    createdSlug = found.slug;
  });

  it('lets a human edit pricing, publish, track views, receive feedback, and capture e-signature', async () => {
    // 1. Human edits line item price
    const detailRes = await fetch(`${baseUrl}/api/proposals/${createdProposalId}`, {
      headers: { Cookie: authCookie },
    });
    const { proposal } = await detailRes.json();
    proposal.lineItems[0].unitPrice = 3000;
    const editRes = await fetch(`${baseUrl}/api/proposals/${createdProposalId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: authCookie,
      },
      body: JSON.stringify({
        lineItems: proposal.lineItems,
        discountPercent: 0,
      }),
    });
    assert.equal(editRes.status, 200);
    const edited = await editRes.json();
    assert.equal(edited.proposal.totals.total, 3000);

    // 2. Publish live
    const pubRes = await fetch(`${baseUrl}/api/proposals/${createdProposalId}/publish`, {
      method: 'POST',
      headers: { Cookie: authCookie },
    });
    assert.equal(pubRes.status, 200);

    // 3. Public client view (no cookie!)
    const publicRes = await fetch(`${baseUrl}/api/public/proposals/${createdSlug}`);
    assert.equal(publicRes.status, 200);
    const publicData = await publicRes.json();
    assert.equal(publicData.proposal.viewCount, 1);
    assert.equal(publicData.proposal.status, 'viewed');

    // 4. Client posts comment / change request
    const cmtRes = await fetch(`${baseUrl}/api/public/proposals/${createdSlug}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authorName: 'Priya Nair',
        message: 'Can we include the optional SDK guides as well?',
      }),
    });
    assert.equal(cmtRes.status, 201);
    const cmtData = await cmtRes.json();
    assert.equal(cmtData.status, 'changes_requested');

    // 5. Client signs with optional add-on selected
    const optionalId = publicData.proposal.lineItems.find((li) => li.optional).id;
    const signRes = await fetch(`${baseUrl}/api/public/proposals/${createdSlug}/sign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        signerName: 'Priya Nair',
        signerTitle: 'VP Engineering',
        signerEmail: 'priya@meridianpay.com',
        signerCompany: 'Meridian Pay',
        signatureType: 'typed',
        signatureValue: 'Priya Nair',
        selectedOptionalIds: [optionalId],
      }),
    });
    assert.equal(signRes.status, 201);
    const signedData = await signRes.json();
    assert.equal(signedData.proposal.status, 'accepted');
    assert.equal(signedData.proposal.totals.total, 3500); // 3000 + 500 optional add-on

    // 6. Prevent double-signing
    const dupSignRes = await fetch(`${baseUrl}/api/public/proposals/${createdSlug}/sign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        signerName: 'Priya Nair',
        signerTitle: 'VP Engineering',
        signerEmail: 'priya@meridianpay.com',
        signerCompany: 'Meridian Pay',
        signatureType: 'typed',
        signatureValue: 'Priya Nair',
        selectedOptionalIds: [],
      }),
    });
    assert.equal(dupSignRes.status, 409);
  });
});
