// 회사 브랜드 자료(로고·포스터): 저장소 밖 폴더 salon-brand/ 에서 빌드 때 읽는다.
// 폴더가 비어 있으면(예: GitHub에서 받은 코드) 기본 그래픽으로 대신한다.
const files = import.meta.glob('../../salon-brand/*.{png,jpg,jpeg,webp,mp4,webm}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const nameFiles = import.meta.glob('../../salon-brand/names.json', { eager: true, import: 'default' }) as Record<string, Record<string, string>>;
const NAMES: Record<string, string> = Object.values(nameFiles)[0] ?? {};

export interface BrandAsset {
  id: string; // 파일 이름
  name: string; // 화면에 보일 이름
  type: 'logo' | 'poster' | 'video';
  url: string;
}

export const BRAND_ASSETS: BrandAsset[] = Object.entries(files)
  .map(([path, url]) => {
    const id = path.split('/').pop()!;
    const base = id.replace(/\.[^.]+$/, '');
    return { id, url, type: /\.(mp4|webm)$/i.test(id) ? 'video' : base.startsWith('logo-') ? 'logo' : 'poster', name: NAMES[id] ?? base.replace(/^(logo|poster)-/, '').replace(/[-_]/g, ' ') } as BrandAsset;
  })
  .sort((a, b) => a.id.localeCompare(b.id));

/** 'brand:<파일>' → 실제 주소. 그 외는 그대로 */
export function resolveSrc(src: string | undefined): string | undefined {
  if (!src?.startsWith('brand:')) return src;
  return BRAND_ASSETS.find((a) => a.id === src.slice(6))?.url;
}

/** 영상 주소인지(LED에 돌아가는 영상) */
export const isVideo = (src: string | undefined) => !!src && /\.(mp4|webm)(\?|$)/i.test(src);

/** 브랜드 자료가 있으면 그것, 없으면 대신할 값 */
export function brandOr(id: string, fallback: string | undefined): string | undefined {
  return BRAND_ASSETS.some((a) => a.id === id) ? `brand:${id}` : fallback;
}
