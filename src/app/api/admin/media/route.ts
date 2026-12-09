import { AccessError, apiError, checkOrigin, requireAdmin } from '@/lib/auth';
import { privateBucket } from '@/lib/config';

const MAX_SIZE = 10 * 1024 * 1024;
function imageType(bytes: Uint8Array): { mime: string; extension: string } | null {
  const starts = (...prefix: number[]) => prefix.every((value, index) => bytes[index] === value);
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: 'image/png', extension: 'png' };
  if (starts(0xff, 0xd8, 0xff)) return { mime: 'image/jpeg', extension: 'jpg' };
  if (starts(0x47, 0x49, 0x46, 0x38) && [0x37, 0x39].includes(bytes[4]) && bytes[5] === 0x61) return { mime: 'image/gif', extension: 'gif' };
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return { mime: 'image/webp', extension: 'webp' };
  return null;
}

export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const { client } = await requireAdmin();
    const length = Number(request.headers.get('content-length'));
    if (length > MAX_SIZE + 4096) throw new AccessError(413, '图片不得大于 10 MB。');
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File) || !file.size) throw new AccessError(400, '请选择图片。');
    if (file.size > MAX_SIZE) throw new AccessError(413, '图片不得大于 10 MB。');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = imageType(bytes);
    if (!type) throw new AccessError(400, '仅支持有效的 PNG、JPG、WebP 或 GIF 图片。');
    const id = crypto.randomUUID();
    const path = `site/${id}.${type.extension}`;
    const { error } = await client.storage.from(privateBucket).upload(path, bytes, { contentType: type.mime, upsert: false });
    if (error) throw error;
    const { error: insertError } = await client.from('media').insert({ id, name: file.name.slice(0, 160), alt: String(form.get('alt') || '').slice(0, 600), mime_type: type.mime, size: file.size, private_path: path });
    if (insertError) { await client.storage.from(privateBucket).remove([path]); throw insertError; }
    return Response.json({ id }, { status: 201 });
  } catch (error) { return apiError(error); }
}

export async function PATCH(request: Request) {
  try {
    checkOrigin(request);
    const { client } = await requireAdmin();
    const { id, alt } = await request.json();
    if (typeof id !== 'string' || typeof alt !== 'string' || alt.length > 600) throw new AccessError(400, '图片说明无效。');
    const { data, error } = await client.from('media').update({ alt }).eq('id', id).select('id').maybeSingle();
    if (error) throw error;
    if (!data) throw new AccessError(404, '素材不存在。');
    return Response.json({ success: true });
  } catch (error) { return apiError(error); }
}

export async function DELETE(request: Request) {
  try {
    checkOrigin(request);
    const { client } = await requireAdmin();
    const { id } = await request.json();
    if (typeof id !== 'string') throw new AccessError(400, '素材标识无效。');
    const { data: asset, error } = await client.from('media').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!asset) throw new AccessError(404, '素材不存在。');
    if (asset.public_path) throw new AccessError(409, '该素材已可公开访问，为保护已发布内容，不能直接删除。');
    const [{ data: content, error: contentError }, { data: pages, error: pageError }] = await Promise.all([client.from('content').select('fields'), client.from('pages').select('html')]);
    if (contentError || pageError) throw new Error('Cannot verify asset references');
    if (JSON.stringify({ content, pages }).includes(`media:${id}`)) throw new AccessError(409, '素材仍被草稿引用，请先替换后再删除。');
    if (asset.private_path) {
      const { error: deleteError } = await client.storage.from(privateBucket).remove([asset.private_path]);
      if (deleteError) throw deleteError;
    }
    const { error: deleteError } = await client.from('media').delete().eq('id', id);
    if (deleteError) throw deleteError;
    return Response.json({ success: true });
  } catch (error) { return apiError(error); }
}
