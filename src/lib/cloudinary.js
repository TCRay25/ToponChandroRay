import { v2 as cloudinary } from 'cloudinary';

let configured = false;

function ensureConfigured() {
  if (configured) return;

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      'Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in .env.local'
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  configured = true;
}

function isRawDocument(fileName = '', mimeType = '') {
  const lowerName = String(fileName).toLowerCase();
  const lowerMime = String(mimeType).toLowerCase();
  return (
    lowerName.endsWith('.pdf') ||
    lowerName.endsWith('.doc') ||
    lowerName.endsWith('.docx') ||
    lowerMime === 'application/pdf' ||
    lowerMime.includes('msword') ||
    lowerMime.includes('officedocument')
  );
}

export async function uploadBufferToCloudinary(buffer, options = {}) {
  ensureConfigured();
  const folder = options.folder || process.env.CLOUDINARY_FOLDER || 'portfolio';
  const resourceType = options.resourceType || 'auto';

  const uploadOptions = {
    folder,
    resource_type: resourceType,
  };

  if (options.publicId) {
    uploadOptions.public_id = options.publicId;
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(uploadOptions, (error, result) => {
      if (error) return reject(error);
      resolve({
        url: result.secure_url,
        publicId: result.public_id,
        resourceType: result.resource_type,
      });
    });

    stream.end(buffer);
  });
}

export async function uploadFormFileToCloudinary(file, folder) {
  if (!file || typeof file.arrayBuffer !== 'function') {
    throw new Error('Invalid file upload.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const fileName = file.name || '';
  const mimeType = file.type || '';

  // PDF/DOC/DOCX files are uploaded as 'raw' so Cloudinary delivers them publicly
  // without hitting the default free-tier PDF image-delivery restriction (401).
  if (isRawDocument(fileName, mimeType)) {
    const extMatch = fileName.match(/\.[a-z0-9]+$/i);
    const ext = extMatch ? extMatch[0].toLowerCase() : '.pdf';
    const baseName = fileName
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40) || 'document';

    return uploadBufferToCloudinary(buffer, {
      folder,
      resourceType: 'raw',
      publicId: `${baseName}_${Date.now()}${ext}`,
    });
  }

  return uploadBufferToCloudinary(buffer, { folder, resourceType: 'auto' });
}
