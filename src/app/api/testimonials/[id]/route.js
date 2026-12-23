import { NextResponse } from 'next/server';
import { queryOne, updateRow } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { uploadFormFileToCloudinary } from '@/lib/cloudinary';
import { mapRowToApi } from '@/lib/mappers';

export async function PUT(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const contentType = request.headers.get('content-type') || '';
    const updates = {};

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      if (formData.has('clientName')) updates.client_name = formData.get('clientName');
      if (formData.has('company')) updates.company = formData.get('company') || '';
      if (formData.has('review')) updates.review = formData.get('review');
      if (formData.has('rating')) updates.rating = Number(formData.get('rating')) || 5;
      if (formData.has('order')) updates.order = Number(formData.get('order')) || 0;

      const file = formData.get('clientImage');
      if (file && typeof file !== 'string' && file.size > 0) {
        const up = await uploadFormFileToCloudinary(file, 'portfolio/testimonials');
        updates.client_image = up.url;
      } else if (typeof file === 'string' && file.trim()) {
        updates.client_image = file.trim();
      }
    } else {
      const body = await request.json();
      if (body.clientName !== undefined) updates.client_name = body.clientName;
      if (body.company !== undefined) updates.company = body.company;
      if (body.review !== undefined) updates.review = body.review;
      if (body.rating !== undefined) updates.rating = Number(body.rating) || 5;
      if (body.clientImage !== undefined) updates.client_image = body.clientImage;
      if (body.order !== undefined) updates.order = Number(body.order) || 0;
    }

    const updated = await updateRow('testimonials', id, updates);
    if (!updated) return NextResponse.json({ success: false, message: 'Testimonial not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data: mapRowToApi(updated) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const deleted = await queryOne(`DELETE FROM public.testimonials WHERE id = $1 RETURNING id`, [id]);
    if (!deleted) return NextResponse.json({ success: false, message: 'Testimonial not found.' }, { status: 404 });
    return NextResponse.json({ success: true, message: 'Testimonial deleted successfully.' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
