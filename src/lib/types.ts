export type ContentField = { label: string; type: 'html' | 'text' | 'url' | 'image'; value: string };
export type ContentRecord = { id: string; category: string; label: string; fields: Record<string, ContentField>; position: number; updated_at?: string };
export type SitePage = { id: string; path: string; title: string; description: string; html: string; position: number; updated_at?: string };
export type MediaAsset = { id: string; name: string; alt: string; mime_type: string; size: number; public_path: string | null; private_path: string | null; created_at?: string };
export type SiteSnapshot = { pages: SitePage[]; content: ContentRecord[]; media: MediaAsset[]; capturedAt?: string };
export type PublishedSite = { revision: number; published_at: string | null; payload: SiteSnapshot };
