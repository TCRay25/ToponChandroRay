import { NextResponse } from 'next/server';
import { queryOne, insertRow } from '@/lib/db';
import { hashPassword, determineInitialRole, signAuthToken, sanitizeUserRow } from '@/lib/auth';

export async function POST(request) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').toLowerCase().trim();
    const password = String(body.password || '');

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { success: false, message: 'Name, valid email, and password (min 6 chars) are required.' },
        { status: 400 }
      );
    }

    const existing = await queryOne(`SELECT id FROM public.users WHERE email = $1`, [email]);
    if (existing) {
      return NextResponse.json(
        { success: false, message: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const { role, isPortfolioProfile } = await determineInitialRole(email);

    const created = await insertRow('users', {
      name,
      email,
      password_hash: passwordHash,
      avatar_url: '/default-profile.jpg',
      provider: 'local',
      is_verified: true,
      role,
      is_portfolio_profile: isPortfolioProfile,
    });

    const token = signAuthToken(created);
    const user = sanitizeUserRow(created);

    return NextResponse.json({ success: true, token, user, data: user }, { status: 201 });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Registration failed.' }, { status: 500 });
  }
}
