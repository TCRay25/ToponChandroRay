import { NextResponse } from 'next/server';
import { upsertGoogleUser, signAuthToken, sanitizeUserRow } from '@/lib/auth';

export async function GET(request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get('code');

  if (!code) {
    return NextResponse.redirect(`${origin}/?authError=missing_code`);
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || '',
        client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || 'Google token exchange failed.');
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const googleProfile = await profileRes.json();
    if (!profileRes.ok || !googleProfile.email) {
      throw new Error('Failed to fetch Google user profile.');
    }

    const dbUser = await upsertGoogleUser({
      email: googleProfile.email,
      name: googleProfile.name,
      avatarUrl: googleProfile.picture,
      googleId: googleProfile.id,
    });

    if (dbUser.is_blocked) {
      return NextResponse.redirect(`${origin}/?authError=blocked`);
    }

    const token = signAuthToken(dbUser);
    const user = sanitizeUserRow(dbUser);

    const params = new URLSearchParams({
      token,
      _id: user.id,
      name: user.name || '',
      email: user.email || '',
      avatarUrl: user.avatarUrl || '',
      role: user.role || 'user',
    });

    return NextResponse.redirect(`${origin}/?${params.toString()}`);
  } catch (error) {
    console.error('Google OAuth callback error:', error);
    return NextResponse.redirect(`${origin}/?authError=google_failed`);
  }
}
