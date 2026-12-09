'use client';
import { createBrowserClient } from '@supabase/ssr';
import { isConfigured, schema, supabaseKey, supabaseUrl } from '../config';

let client: ReturnType<typeof createBrowserClient> | undefined;
export function browserClient() {
  if (!isConfigured) throw new Error('尚未配置 Supabase 连接。请设置环境变量后重新部署。');
  client ??= createBrowserClient(supabaseUrl, supabaseKey, { db: { schema } });
  return client;
}
