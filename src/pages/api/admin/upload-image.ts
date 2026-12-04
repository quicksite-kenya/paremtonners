import type { APIRoute } from 'astro';
import { randomUUID } from 'node:crypto';
import { getDb } from '../../../lib/db';
import { isRequestAuthenticated } from '../../../lib/auth';

export const prerender = false;

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function isValidImageSignature(bytes: Uint8Array, mimeType: string): boolean {
  if (mimeType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (mimeType === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (mimeType === 'image/webp') {
    return (
      String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
    );
  }

  return false;
}

export const POST: APIRoute = async ({ request }) => {
  if (!isRequestAuthenticated(request)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  }

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid upload form.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const file = formData.get('file');

  if (!(file instanceof File) || file.size === 0) {
    return new Response(JSON.stringify({ error: 'Please select an image.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (file.size > MAX_FILE_SIZE) {
    return new Response(JSON.stringify({ error: 'Image must be 5 MB or smaller.' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const extensions: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  };

  const extension = extensions[file.type];

  if (!extension) {
    return new Response(JSON.stringify({ error: 'Only JPEG, PNG and WebP images are allowed.' }), {
      status: 415,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());

    if (!isValidImageSignature(bytes, file.type)) {
      return new Response(JSON.stringify({ error: 'The selected file is not a valid image.' }), {
        status: 415,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const storagePath = `${randomUUID()}.${extension}`;

    const { error } = await getDb()
      .storage
      .from('product-images')
      .upload(storagePath, bytes, {
        contentType: file.type,
        cacheControl: '31536000',
        upsert: false,
      });

    if (error) {
      console.error('Product image upload failed:', error);
      return new Response(JSON.stringify({ error: 'Unable to upload image to storage.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    const { data } = getDb()
      .storage
      .from('product-images')
      .getPublicUrl(storagePath);

    return new Response(JSON.stringify({ imageUrl: data.publicUrl }), {
      status: 201,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Product image upload error:', error);
    return new Response(JSON.stringify({ error: 'Unexpected error while uploading image.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
};
