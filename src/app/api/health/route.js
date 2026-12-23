import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    success: true,
    status: 'ok',
    stack: {
      framework: 'Next.js App Router',
      database: 'Supabase PostgreSQL (Direct pg)',
      auth: 'JWT + Google OAuth 2.0',
      storage: 'Cloudinary',
    },
    timestamp: new Date().toISOString(),
  });
}
