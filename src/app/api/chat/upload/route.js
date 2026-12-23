import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { uploadBufferToCloudinary, uploadFormFileToCloudinary } from '@/lib/cloudinary';

export const dynamic = 'force-dynamic';

function detectAttachmentType(fileName = '', mimeType = '') {
  const mime = String(mimeType).toLowerCase();
  const name = String(fileName).toLowerCase();

  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/.test(name)) {
    return 'image';
  }
  if (mime.startsWith('audio/') || /\.(webm|ogg|mp3|wav|m4a|aac)$/.test(name)) {
    if (mime.startsWith('video/')) return 'video';
    return 'audio';
  }
  if (mime.startsWith('video/') || /\.(mp4|mov|mkv|avi)$/.test(name)) {
    return 'video';
  }
  return 'file';
}

export async function POST(request) {
  const { error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const explicitType = formData.get('attachmentType');

    if (!file || typeof file === 'string') {
      return NextResponse.json({ success: false, message: 'No file uploaded.' }, { status: 400 });
    }

    const fileName = file.name || `chat_${Date.now()}`;
    const mimeType = file.type || '';
    const attachmentType =
      explicitType && ['image', 'video', 'audio', 'file'].includes(String(explicitType))
        ? String(explicitType)
        : detectAttachmentType(fileName, mimeType);

    let uploaded;
    if (attachmentType === 'audio' || attachmentType === 'video') {
      // Cloudinary stores audio & video under resource_type: 'video'
      const buffer = Buffer.from(await file.arrayBuffer());
      uploaded = await uploadBufferToCloudinary(buffer, {
        folder: 'portfolio/chat',
        resourceType: 'video',
      });
    } else {
      uploaded = await uploadFormFileToCloudinary(file, 'portfolio/chat');
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          url: uploaded.url,
          attachmentType,
          attachmentName: fileName,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Chat upload error:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Upload failed.' },
      { status: 500 }
    );
  }
}
