import { NextResponse } from 'next/server';
import { queryRows, insertRow } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { uploadFormFileToCloudinary } from '@/lib/cloudinary';
import { mapRowToApi, mapRowsToApi } from '@/lib/mappers';

export async function GET() {
  try {
    const rows = await queryRows(`SELECT * FROM public.certificates ORDER BY "order" ASC, issue_date DESC`);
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
    let name, organization, issueDate, credentialLink, certificateImage, order;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      name = formData.get('name');
      organization = formData.get('organization');
      issueDate = formData.get('issueDate');
      credentialLink = formData.get('credentialLink') || '';
      order = Number(formData.get('order')) || 0;

      const file = formData.get('certificateImage');
      if (file && typeof file !== 'string' && file.size > 0) {
        const up = await uploadFormFileToCloudinary(file, 'portfolio/certificates');
        certificateImage = up.url;
      } else if (typeof file === 'string') {
        certificateImage = file;
      }
    } else {
      const body = await request.json();
      ({ name, organization, issueDate, credentialLink = '', certificateImage = '', order = 0 } = body);
    }

    if (!name || !organization || !issueDate || !certificateImage) {
      return NextResponse.json(
        { success: false, message: 'Name, organization, issueDate, and certificateImage are required.' },
        { status: 400 }
      );
    }

    const created = await insertRow('certificates', {
      name,
      organization,
      issue_date: issueDate,
      credential_link: credentialLink,
      certificate_image: certificateImage,
      order: Number(order) || 0,
    });
    return NextResponse.json({ success: true, data: mapRowToApi(created) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
