import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function GET(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const profile = await queryOne(
      `SELECT project_estimator FROM public.users WHERE is_portfolio_profile = true LIMIT 1`
    );

    const estimator = profile?.project_estimator || {};
    const projectTypes = Array.isArray(estimator.projectTypes) ? estimator.projectTypes : [];
    const features = Array.isArray(estimator.features) ? estimator.features : [];

    return NextResponse.json({
      success: true,
      data: {
        projectTypes: projectTypes.map((item) => ({
          id: item.id,
          name: item.name,
          basePrice: item.basePrice,
          baseDays: item.baseDays,
        })),
        features: features.map((item) => ({
          id: item.id,
          name: item.name,
          price: item.price,
          days: item.days,
        })),
        totals: {
          projectTypes: projectTypes.length,
          features: features.length,
          maxBasePrice: projectTypes.reduce((max, item) => Math.max(max, item.basePrice || 0), 0),
          averageBaseDays: projectTypes.length
            ? Math.round(
                projectTypes.reduce((sum, item) => sum + (item.baseDays || 0), 0) / projectTypes.length
              )
            : 0,
        },
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
