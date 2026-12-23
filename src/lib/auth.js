import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { NextResponse } from 'next/server';
import { queryOne, insertRow } from './db';
import { mapSafeUser } from './mappers';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured in .env');
  }
  return secret;
}

export function signAuthToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export async function comparePassword(password, hash) {
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}

export async function determineInitialRole(email) {
  const normalized = String(email || '').toLowerCase().trim();
  const adminEmail = String(process.env.ADMIN_EMAIL || '').toLowerCase().trim();

  const adminRow = await queryOne(
    `SELECT COUNT(*)::int AS count FROM public.users WHERE role = 'admin' AND deleted_at IS NULL`
  );
  const portfolioRow = await queryOne(
    `SELECT COUNT(*)::int AS count FROM public.users WHERE is_portfolio_profile = true AND deleted_at IS NULL`
  );

  const shouldBeAdmin =
    (adminEmail && normalized === adminEmail) || (adminRow?.count || 0) === 0;
  const shouldBePortfolioProfile =
    shouldBeAdmin && (portfolioRow?.count || 0) === 0;

  return {
    role: shouldBeAdmin ? 'admin' : 'user',
    isPortfolioProfile: shouldBePortfolioProfile,
  };
}

export async function upsertGoogleUser({ email, name, avatarUrl, googleId }) {
  const normalized = String(email || '').toLowerCase().trim();

  let existing = await queryOne(
    `SELECT * FROM public.users WHERE (provider = 'google' AND provider_id = $1) OR email = $2 LIMIT 1`,
    [googleId, normalized]
  );

  if (existing) {
    if (existing.deleted_at) {
      throw new Error('Account has been deleted.');
    }
    const updated = await queryOne(
      `UPDATE public.users
       SET provider = COALESCE(provider, 'google'),
           provider_id = COALESCE(provider_id, $1),
           avatar_url = COALESCE(NULLIF(avatar_url, ''), $2),
           is_verified = true
       WHERE id = $3
       RETURNING *`,
      [googleId, avatarUrl || '/default-profile.jpg', existing.id]
    );
    return updated || existing;
  }

  const { role, isPortfolioProfile } = await determineInitialRole(normalized);

  return insertRow('users', {
    name: name || normalized.split('@')[0] || 'User',
    email: normalized,
    avatar_url: avatarUrl || '/default-profile.jpg',
    provider: 'google',
    provider_id: googleId,
    is_verified: true,
    role,
    is_portfolio_profile: isPortfolioProfile,
  });
}

export function sanitizeUserRow(row) {
  if (!row) return null;
  const mapped = mapSafeUser(row);
  delete mapped.passwordHash;
  return mapped;
}

export async function getAuthUser(request) {
  const authHeader = request.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return { user: null, status: 401, error: 'Not authorized, no token provided.' };
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return { user: null, status: 401, error: 'Not authorized, empty token.' };
  }

  try {
    const decoded = verifyAuthToken(token);
    const dbUser = await queryOne(
      `SELECT * FROM public.users WHERE id = $1 AND deleted_at IS NULL`,
      [decoded.id]
    );

    if (!dbUser) {
      return { user: null, status: 401, error: 'User not found.' };
    }

    if (dbUser.is_blocked) {
      return { user: null, status: 403, error: 'Your account has been blocked.' };
    }

    return { user: sanitizeUserRow(dbUser), rawUser: dbUser };
  } catch (err) {
    return {
      user: null,
      status: 401,
      error: err?.message || 'Not authorized, token invalid or expired.',
    };
  }
}

export async function requireAuth(request) {
  const result = await getAuthUser(request);
  if (!result.user) {
    return {
      error: NextResponse.json(
        { success: false, message: result.error || 'Unauthorized' },
        { status: result.status || 401 }
      ),
    };
  }
  return result;
}

export async function requireAdmin(request) {
  const result = await requireAuth(request);
  if (result.error) return result;

  if (result.user.role !== 'admin') {
    return {
      error: NextResponse.json(
        { success: false, message: 'Admin access required.' },
        { status: 403 }
      ),
    };
  }

  return result;
}
