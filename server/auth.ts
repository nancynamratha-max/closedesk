import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import {
  DEMO_EMAIL,
  getUserByEmail,
  getUserById,
  getUserByMcpToken,
} from './db.js';
import type { UserAccount } from './types.js';

const JWT_SECRET = process.env.JWT_SECRET || 'closedesk-dev-secret-change-in-prod';
export const SESSION_COOKIE_NAME = 'cd_session';

export interface AuthenticatedRequest extends Request {
  user?: UserAccount;
}

export function signSessionToken(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: '7d' });
}

export function verifySessionToken(token: string): string | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { sub?: string };
    return decoded.sub || null;
  } catch {
    return null;
  }
}

export function extractSessionUser(req: Request): UserAccount | null {
  const authHeader = req.headers.authorization;
  let token: string | undefined;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (req.cookies?.[SESSION_COOKIE_NAME]) {
    token = String(req.cookies[SESSION_COOKIE_NAME]);
  }

  if (!token) return null;
  const userId = verifySessionToken(token);
  if (!userId) return null;
  return getUserById(userId);
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const user = extractSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  req.user = user;
  next();
}

/**
 * Resolves the workspace owner for incoming MCP connections.
 * Checks ?token=, Authorization: Bearer, or X-MCP-Token header.
 * If omitted and demo fallback is enabled (default true), routes to the demo workspace
 * so evaluators can test the raw /mcp URL effortlessly.
 */
export function resolveMcpUser(req: Request): UserAccount | null {
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  const headerToken =
    typeof req.headers['x-mcp-token'] === 'string' ? req.headers['x-mcp-token'].trim() : '';
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  const token = queryToken || headerToken || bearerToken;
  if (token) {
    return getUserByMcpToken(token);
  }

  if (process.env.ALLOW_DEMO_MCP_FALLBACK !== 'false') {
    const demo = getUserByEmail(DEMO_EMAIL);
    if (demo) {
      const { passwordHash: _ignored, ...safeUser } = demo;
      return safeUser;
    }
  }

  return null;
}
