import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { uploadFormFileToCloudinary } from '@/lib/cloudinary';

export async function POST(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!file || typeof file === 'string') {
      return NextResponse.json({ success: false, message: 'No file uploaded.' }, { status: 400 });
    }

    const uploaded = await uploadFormFileToCloudinary(file, 'portfolio/uploads');
    return NextResponse.json({ success: true, message: 'File uploaded', data: { url: uploaded.url } }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Upload failed.' }, { status: 500 });
  }
}
