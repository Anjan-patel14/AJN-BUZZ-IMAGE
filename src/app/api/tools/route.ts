import { IMAGE_TOOLS, TOOL_CATEGORIES, type ToolCategory } from '@/lib/image-tools';
import { SITE_URL } from '@/lib/seo';
import { apiJson, sanitizeText } from '@/lib/server-api';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawCategory = sanitizeText(searchParams.get('category') || 'All', 32);
  const rawQuery = sanitizeText(searchParams.get('q') || '', 120).toLowerCase();

  const category: 'All' | ToolCategory = TOOL_CATEGORIES.includes(rawCategory as 'All' | ToolCategory)
    ? (rawCategory as 'All' | ToolCategory)
    : 'All';

  const tokens = rawQuery ? rawQuery.split(/\s+/).filter(Boolean) : [];

  const matched = IMAGE_TOOLS.filter((tool) => {
    if (category !== 'All' && tool.category !== category) return false;
    if (tokens.length === 0) return true;
    const haystack =
      `${tool.id} ${tool.name} ${tool.shortName} ${tool.category} ${tool.summary} ${tool.formats} ${tool.seoKeywords.join(' ')}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });

  const categoryCounts: Record<string, number> = { All: IMAGE_TOOLS.length };
  for (const tool of IMAGE_TOOLS) {
    categoryCounts[tool.category] = (categoryCounts[tool.category] || 0) + 1;
  }

  return apiJson(
    {
      ok: true,
      total: IMAGE_TOOLS.length,
      count: matched.length,
      category,
      query: rawQuery,
      categories: categoryCounts,
      tools: matched.map((tool) => ({
        id: tool.id,
        name: tool.name,
        shortName: tool.shortName,
        category: tool.category,
        workflow: tool.workflow,
        summary: tool.summary,
        formats: tool.formats,
        featured: Boolean(tool.featured),
        preset: tool.preset ?? null,
        url: `${SITE_URL}/${tool.id}`,
        previewImage: `${SITE_URL}/seo-tools/${tool.id}.svg`,
        keywords: tool.seoKeywords,
      })),
    },
    { cacheControl: 'public, max-age=300, stale-while-revalidate=600' }
  );
}
