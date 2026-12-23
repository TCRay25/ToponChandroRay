import { NextResponse } from 'next/server';
import { queryRows, insertRow } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { uploadFormFileToCloudinary } from '@/lib/cloudinary';
import { mapRowToApi, mapRowsToApi } from '@/lib/mappers';

export async function GET() {
  try {
    const rows = await queryRows(`SELECT * FROM public.testimonials ORDER BY "order" ASC, created_at DESC`);
    return NextResponse.json({ success: true, data: mapRowsToApi(rows) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function POST(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const contentType = request.headers.get('content-type') || '';
    let clientName, company, review, rating, clientImage, order;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      clientName = formData.get('clientName');
      company = formData.get('company') || '';
      review = formData.get('review');
      rating = Number(formData.get('rating')) || 5;
      order = Number(formData.get('order')) || 0;

      const file = formData.get('clientImage');
      if (file && typeof file !== 'string' && file.size > 0) {
        const up = await uploadFormFileToCloudinary(file, 'portfolio/testimonials');
        clientImage = up.url;
      } else if (typeof file === 'string') {
        clientImage = file;
      } else {
        clientImage = '';
      }
    } else {
      const body = await request.json();
      ({ clientName, company = '', review, rating = 5, clientImage = '', order = 0 } = body);
    }

    if (!clientName || !review) {
      return NextResponse.json(
        { success: false, message: 'clientName and review are required.' },
        { status: 400 }
      );
    }

    const created = await insertRow('testimonials', {
      client_name: clientName,
      company,
      review,
      rating: Number(rating) || 5,
      client_image: clientImage,
      order: Number(order) || 0,
    });
    return NextResponse.json({ success: true, data: mapRowToApi(created) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
