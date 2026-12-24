import "server-only";
import { prisma } from "@/lib/db/prisma";
import {
  DEFAULT_SITE_SETTINGS,
  SITE_NAME_MAX_LENGTH,
  SITE_SUBTITLE_MAX_LENGTH,
  type SiteSettings,
} from "@/lib/site";

const SITE_NAME_KEY = "site_name";
const SITE_SUBTITLE_KEY = "site_subtitle";
const SETTINGS_CACHE_TTL_MS = 60_000;

let settingsCache: { value: SiteSettings; expiresAt: number } | null = null;
let settingsInflight: Promise<SiteSettings> | null = null;
let settingsVersion = 0;

/** 仅供测试清空进程内站点设置缓存。 */
export function resetSiteSettingsCacheForTests() {
  settingsVersion += 1;
  settingsCache = null;
  settingsInflight = null;
}

async function fetchSiteSettings(): Promise<SiteSettings> {
  try {
    const rows = await prisma.siteSetting.findMany({
      where: { key: { in: [SITE_NAME_KEY, SITE_SUBTITLE_KEY] } },
      select: { key: true, value: true },
    });

    const map = new Map(rows.map((row) => [row.key, row.value]));
    const storedName = map.get(SITE_NAME_KEY)?.trim();
    const storedSubtitle = map.get(SITE_SUBTITLE_KEY);

    return {
      siteName: storedName || DEFAULT_SITE_SETTINGS.siteName,
      siteSubtitle:
        storedSubtitle !== undefined
          ? storedSubtitle.trim()
          : DEFAULT_SITE_SETTINGS.siteSubtitle,
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

/** 读取站点名称与副标题；未配置时回退默认值。 */
export async function loadSiteSettings(): Promise<SiteSettings> {
  if (settingsCache && settingsCache.expiresAt > Date.now()) {
    return settingsCache.value;
  }
  if (settingsInflight) return settingsInflight;

  const version = settingsVersion;
  const request = fetchSiteSettings()
    .then((value) => {
      if (version === settingsVersion) {
        settingsCache = { value, expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS };
      }
      return value;
    })
    .finally(() => {
      if (settingsInflight === request) settingsInflight = null;
    });
  settingsInflight = request;
  return request;
}

/** 校验并持久化站点名称与副标题。 */
export async function saveSiteSettings(input: SiteSettings): Promise<SiteSettings> {
  const siteName = input.siteName.trim();
  const siteSubtitle = input.siteSubtitle.trim();

  if (!siteName || siteName.length > SITE_NAME_MAX_LENGTH) {
    throw new Error(`站点名称需为 1-${SITE_NAME_MAX_LENGTH} 个字符`);
  }
  if (siteSubtitle.length > SITE_SUBTITLE_MAX_LENGTH) {
    throw new Error(`副标题不能超过 ${SITE_SUBTITLE_MAX_LENGTH} 个字符`);
  }

  const now = BigInt(Date.now());
  await prisma.$transaction([
    prisma.siteSetting.upsert({
      where: { key: SITE_NAME_KEY },
      create: { key: SITE_NAME_KEY, value: siteName, updatedAt: now },
      update: { value: siteName, updatedAt: now },
    }),
    prisma.siteSetting.upsert({
      where: { key: SITE_SUBTITLE_KEY },
      create: { key: SITE_SUBTITLE_KEY, value: siteSubtitle, updatedAt: now },
      update: { value: siteSubtitle, updatedAt: now },
    }),
  ]);

  const saved = { siteName, siteSubtitle };
  settingsVersion += 1;
  settingsCache = { value: saved, expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS };
  settingsInflight = null;
  return saved;
}
