import { NextResponse } from 'next/server';
import { queryOne, updateRow } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { mapPublicProfile, pickSnakeFields } from '@/lib/mappers';

const ALLOWED_PROFILE_UPDATES = [
  'title',
  'bio',
  'socials',
  'stats',
  'skills',
  'avatarUrl',
  'videos',
  'paymentMethods',
  'projectEstimator',
  'websiteSettings',
  'heroSection',
  'aboutSection',
  'contactInfo',
  'seoSettings',
  'themeSettings',
  'navigation',
  'sectionVisibility',
  'projectSection',
  'videoSection',
  'certificateSection',
  'educationSection',
  'testimonialSection',
  'estimatorSection',
  'careerStartDate',
];

export async function GET() {
  try {
    const profile = await queryOne(
      `SELECT * FROM public.users WHERE is_portfolio_profile = true AND deleted_at IS NULL LIMIT 1`
    );

    if (!profile) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Portfolio profile not found. Sign in as admin to initialize your portfolio profile.',
        },
        { status: 404 }
      );
    }

    const mapped = mapPublicProfile(profile);
    delete mapped.passwordHash;
    return NextResponse.json({ success: true, data: mapped });
  } catch (error) {
    console.error('GET /api/profile error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function PUT(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const existing = await queryOne(
      `SELECT id FROM public.users WHERE is_portfolio_profile = true AND deleted_at IS NULL LIMIT 1`
    );

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          message: 'Portfolio profile to update not found.',
        },
        { status: 404 }
      );
    }

    const updates = pickSnakeFields(body, ALLOWED_PROFILE_UPDATES);
    const updated = await updateRow('users', existing.id, updates);
    const mapped = mapPublicProfile(updated);
    delete mapped.passwordHash;

    return NextResponse.json({
      success: true,
      message: 'Profile updated successfully.',
      data: mapped,
    });
  } catch (error) {
    console.error('PUT /api/profile error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
