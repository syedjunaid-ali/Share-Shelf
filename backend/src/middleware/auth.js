import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

export function getJwtSecret() {
  return process.env.JWT_SECRET || 'shareshelf-dev-jwt-secret-change-me';
}

export function signJwt(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

async function resolveUserFromHeader(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.sub);
    if (!user || user.isSuspended) return null;
    return user;
  } catch {
    return null;
  }
}

export async function protect(req, res, next) {
  const user = await resolveUserFromHeader(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  req.user = user;
  next();
}

export async function optionalAuth(req, _res, next) {
  req.user = await resolveUserFromHeader(req);
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
}

export function requireLenderCapability(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.user.accountMode === 'borrower') {
    return res.status(403).json({
      error: 'Your profile is set to Borrower-only mode. Switch to Lender or Both in Profile to share items.',
    });
  }
  next();
}

export function requireBorrowerCapability(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.user.accountMode === 'lender') {
    return res.status(403).json({
      error: 'Your profile is set to Lender-only mode. Switch to Borrower or Both in Profile to borrow items.',
    });
  }
  next();
}
