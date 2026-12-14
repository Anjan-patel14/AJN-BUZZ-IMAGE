import { IMAGE_TOOLS } from '@/lib/image-tools';
import { apiJson, getFeedbackCount } from '@/lib/server-api';

export async function GET() {
  const uniqueToolIds = new Set(IMAGE_TOOLS.map((t) => t.id));
  const uniqueWorkflows = new Set(IMAGE_TOOLS.map((t) => t.workflow));
  const memoryRssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));

  return apiJson(
    {
      ok: true,
      status: 'ok',
      product: 'AJN Buzz Image',
      version: '6.2.0',
      public_tools: IMAGE_TOOLS.length,
      tools_verified: uniqueToolIds.size === IMAGE_TOOLS.length,
      unique_workflows: uniqueWorkflows.size,
      processing: 'browser-local',
      target_size_compression: true,
      seo_ready: true,
      image_sitemap: true,
      ads_txt: true,
      sitemap_registry_sync: true,
      all_tools_explicit: true,
      stale_selection_fix: true,
      edge_connected_background_removal: true,
      watermark_positions: true,
      photo_signature_suite: true,
      physical_units: ['px', 'cm', 'mm', 'in'],
      dpi_tools: true,
      signature_tools: true,
      photo_presets: true,
      account_required: false,
      feedback_received_session: getFeedbackCount(),
      uptime_seconds: Math.round(process.uptime()),
      memory_rss_mb: memoryRssMb,
      endpoints: ['/api/health', '/api/config', '/api/tools', '/api/feedback', '/sitemap.xml', '/image-sitemap.xml'],
      server_time: new Date().toISOString(),
    },
    { cacheControl: 'no-store' }
  );
}
