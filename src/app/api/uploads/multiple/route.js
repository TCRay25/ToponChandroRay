import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { uploadFormFileToCloudinary } from '@/lib/cloudinary';

export async function POST(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const formData = await request.formData();
    const files = formData.getAll('files').filter((f) => f && typeof f !== 'string');
    if (!files.length) {
      return NextResponse.json({ success: false, message: 'No files uploaded.' }, { status: 400 });
    }

    const uploaded = await Promise.all(
      files.map((file) => uploadFormFileToCloudinary(file, 'portfolio/uploads'))
    );

    return NextResponse.json(
      { success: true, message: 'Files uploaded', data: uploaded.map((u) => ({ url: u.url })) },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Upload failed.' }, { status: 500 });
  }
}
