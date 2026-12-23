import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { comparePassword, signAuthToken, sanitizeUserRow } from '@/lib/auth';

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').toLowerCase().trim();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json(
        { success: false, message: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const dbUser = await queryOne(
      `SELECT * FROM public.users WHERE email = $1 AND deleted_at IS NULL`,
      [email]
    );

    if (!dbUser || !dbUser.password_hash) {
      return NextResponse.json(
        { success: false, message: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    if (dbUser.is_blocked) {
      return NextResponse.json(
        { success: false, message: 'Your account has been blocked.' },
        { status: 403 }
      );
    }

    const valid = await comparePassword(password, dbUser.password_hash);
    if (!valid) {
      return NextResponse.json(
        { success: false, message: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const token = signAuthToken(dbUser);
    const user = sanitizeUserRow(dbUser);

    return NextResponse.json({ success: true, token, user, data: user });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Login failed.' }, { status: 500 });
  }
}
