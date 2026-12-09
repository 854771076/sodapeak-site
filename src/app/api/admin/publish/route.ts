import { apiError, checkOrigin, requireAdmin, AccessError } from '@/lib/auth';
import { privateBucket, publicBucket } from '@/lib/config';
import type { ContentRecord, MediaAsset, SitePage } from '@/lib/types';
import { isSafeUrl } from '@/lib/content-security';

export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const { client } = await requireAdmin();
    const { revision } = await request.json();
    if (!Number.isInteger(revision) || revision < 0) throw new AccessError(400, '发布版本无效。');
    const [{ data: content, error }, { data: pages, error: pageError }, { data: media, error: mediaError }] = await Promise.all([
      client.from('content').select('*'), client.from('pages').select('*'), client.from('media').select('*'),
    ]);
    if (error || pageError || mediaError || !pages?.length) throw new Error('Cannot load draft content');
    const values = (content as ContentRecord[]).flatMap(record => Object.values(record.fields));
    for (const field of values) {
      if (field.type === 'url' && !isSafeUrl(field.value, true)) throw new AccessError(400, '购买链接必须是有效的 HTTPS 地址。');
    }
    const draftText = [...values.map(field => field.value), ...(pages as SitePage[]).map(page => page.html)].join('\n');
    for (const asset of media as MediaAsset[]) {
      if (!draftText.includes(`media:${asset.id}`)) continue;
      if (!asset.public_path && asset.private_path) {
        const { error: copyError } = await client.storage.from(privateBucket).copy(asset.private_path, asset.private_path, { destinationBucket: publicBucket });
        if (copyError && !copyError.message.toLowerCase().includes('already exists')) throw copyError;
        const publicPath = client.storage.from(publicBucket).getPublicUrl(asset.private_path).data.publicUrl;
        const { error: updateError } = await client.from('media').update({ public_path: publicPath }).eq('id', asset.id);
        if (updateError) throw updateError;
      }
    }
    const { data, error: publishError } = await client.rpc('publish_site', { expected_revision: revision });
    if (publishError?.code === '40001') throw new AccessError(409, '其他管理员已发布新版本。请刷新后重试。');
    if (publishError) throw publishError;
    return Response.json({ revision: data, message: '发布成功，公开网站已更新。' });
  } catch (error) { return apiError(error); }
}
