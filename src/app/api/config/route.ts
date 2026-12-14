import { IMAGE_TOOLS, TOOL_CATEGORIES } from '@/lib/image-tools';
import { isAdsEnabled } from '@/lib/ads';
import { SITE_URL } from '@/lib/seo';
import { apiJson } from '@/lib/server-api';

export async function GET() {
  return apiJson(
    {
      ok: true,
      product: 'AJN Buzz Image',
      version: '6.2.0',
      site_url: SITE_URL,
      public_tools: IMAGE_TOOLS.length,
      categories: TOOL_CATEGORIES.filter((c) => c !== 'All'),
      processing: 'browser-local',
      target_size_compression: true,
      seo_ready: true,
      ads_txt: true,
      sitemap_registry_sync: true,
      all_tools_explicit: true,
      stale_selection_fix: true,
      pdf_shortcuts: 'https://ajnpdf.com',
      photo_signature_suite: true,
      physical_units: ['px', 'cm', 'mm', 'in'],
      dpi_tools: true,
      signature_tools: true,
      photo_presets: true,
      account_required: false,
      batch_limit: Number(process.env.NEXT_PUBLIC_IMAGE_BATCH_LIMIT || 20),
      max_input_mb: Number(process.env.NEXT_PUBLIC_IMAGE_MAX_INPUT_MB || 30),
      ads_enabled: isAdsEnabled(),
      api_endpoints: {
        health: '/api/health',
        config: '/api/config',
        tools: '/api/tools',
        feedback: '/api/feedback',
      },
    },
    { cacheControl: 'public, max-age=60, stale-while-revalidate=300' }
  );
}
