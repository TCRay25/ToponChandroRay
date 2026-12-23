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
      if (formData.has('name')) updates.name = formData.get('name');
      if (formData.has('organization')) updates.organization = formData.get('organization');
      if (formData.has('issueDate')) updates.issue_date = formData.get('issueDate');
      if (formData.has('credentialLink')) updates.credential_link = formData.get('credentialLink') || '';
      if (formData.has('order')) updates.order = Number(formData.get('order')) || 0;

      const file = formData.get('certificateImage');
      if (file && typeof file !== 'string' && file.size > 0) {
        const up = await uploadFormFileToCloudinary(file, 'portfolio/certificates');
        updates.certificate_image = up.url;
      } else if (typeof file === 'string' && file.trim()) {
        updates.certificate_image = file.trim();
      }
    } else {
      const body = await request.json();
      if (body.name !== undefined) updates.name = body.name;
      if (body.organization !== undefined) updates.organization = body.organization;
      if (body.issueDate !== undefined) updates.issue_date = body.issueDate;
      if (body.credentialLink !== undefined) updates.credential_link = body.credentialLink;
      if (body.certificateImage !== undefined) updates.certificate_image = body.certificateImage;
      if (body.order !== undefined) updates.order = Number(body.order) || 0;
    }

    const updated = await updateRow('certificates', id, updates);
    if (!updated) return NextResponse.json({ success: false, message: 'Certificate not found.' }, { status: 404 });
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
    const deleted = await queryOne(`DELETE FROM public.certificates WHERE id = $1 RETURNING id`, [id]);
    if (!deleted) return NextResponse.json({ success: false, message: 'Certificate not found.' }, { status: 404 });
    return NextResponse.json({ success: true, message: 'Certificate deleted successfully.' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
