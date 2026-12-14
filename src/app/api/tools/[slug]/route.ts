import { IMAGE_TOOLS, TOOL_MAP, type ToolId } from '@/lib/image-tools';
import { SITE_URL } from '@/lib/seo';
import { apiError, apiJson, sanitizeText } from '@/lib/server-api';

function pixelsAtDpi(value: number, unit: 'px' | 'cm' | 'mm' | 'in', dpi: number): number {
  if (unit === 'px') return Math.round(value);
  if (unit === 'in') return Math.round(value * dpi);
  if (unit === 'cm') return Math.round((value / 2.54) * dpi);
  return Math.round((value / 25.4) * dpi);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug?: string }> }
) {
  const params = context?.params ? await context.params : {};
  const slug = sanitizeText(params?.slug || '', 64).toLowerCase();
  const tool = TOOL_MAP.get(slug as ToolId);

  if (!tool) {
    return apiError('Requested image tool was not found.', 404);
  }

  const related = IMAGE_TOOLS.filter((item) => item.id !== tool.id && item.category === tool.category)
    .slice(0, 6)
    .map((item) => ({
      id: item.id,
      name: item.name,
      url: `${SITE_URL}/${item.id}`,
    }));

  const calculatedPixels = tool.preset
    ? {
        width: pixelsAtDpi(tool.preset.width, tool.preset.unit, tool.preset.dpi),
        height: pixelsAtDpi(tool.preset.height, tool.preset.unit, tool.preset.dpi),
        dpi: tool.preset.dpi,
      }
    : null;

  return apiJson(
    {
      ok: true,
      tool: {
        id: tool.id,
        name: tool.name,
        shortName: tool.shortName,
        category: tool.category,
        workflow: tool.workflow,
        summary: tool.summary,
        description: tool.description,
        formats: tool.formats,
        local: tool.local,
        defaultUnit: tool.defaultUnit ?? null,
        preset: tool.preset ?? null,
        calculatedPixels,
        seo: {
          title: tool.seoTitle,
          description: tool.seoDescription,
          keywords: tool.seoKeywords,
          canonical: `${SITE_URL}/${tool.id}`,
          previewImage: `${SITE_URL}/seo-tools/${tool.id}.svg`,
        },
        related,
      },
    },
    { cacheControl: 'public, max-age=300, stale-while-revalidate=600' }
  );
}
