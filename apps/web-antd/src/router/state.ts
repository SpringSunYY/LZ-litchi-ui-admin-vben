/**
 * 路由跳转时传递的临时状态(不走 URL)
 *
 * 统一缓存到 localStorage：刷新页面不丢，每次写入覆盖旧值。
 * 缓存的都是临时数据，有效期 3 天，过期自动清理。
 */

/** 缓存有效期：3 天 */
const CACHE_EXPIRE_MS = 3 * 24 * 60 * 60 * 1000;
/**
 * 「下一次导航」的追加标题有效期：只有刚设置完马上跳转才有效。
 * 超时不再使用，避免残留的标题串到后面无关的页面上。
 */
const NEXT_TITLE_EXPIRE_MS = 10 * 1000;
/** 缓存键统一前缀 */
const CACHE_PREFIX = 'router:cache:';
/** 追加标题：按路径缓存的键前缀 */
const EXTRA_TITLE_SCOPE = 'extra-title';
/** 追加标题：尚未绑定路径的下一次导航 */
const EXTRA_TITLE_NEXT_KEY = `${EXTRA_TITLE_SCOPE}:next`;
/** 暂存数据的键前缀（任意业务共用） */
const PENDING_DATA_SCOPE = 'pending-data';

interface CacheEntry<T> {
  /** 过期时间戳 */
  expireAt: number;
  value: T;
}

function scopedKey(scope: string, fullPath: string) {
  return `${CACHE_PREFIX}${scope}:${fullPath}`;
}

/** 写入一条缓存，覆盖旧值 */
function writeCacheEntry(key: string, value: unknown, expireMs: number) {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        value,
        expireAt: Date.now() + expireMs,
      } satisfies CacheEntry<unknown>),
    );
  } catch {
    // 数据过大等异常时降级为不缓存
  }
}

/** 清理已过期的缓存，避免脏数据堆积 */
function sweepExpiredCache() {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (!key?.startsWith(CACHE_PREFIX)) {
      continue;
    }
    try {
      const entry = JSON.parse(
        localStorage.getItem(key) ?? '',
      ) as CacheEntry<unknown>;
      if (!entry || entry.expireAt < Date.now()) {
        localStorage.removeItem(key);
      }
    } catch {
      localStorage.removeItem(key);
    }
  }
}

/**
 * 写入缓存：不管是什么数据，统一序列化缓存，覆盖旧值，有效期 3 天
 * 传 undefined 表示删除
 */
export function setCacheData(key: string, value?: unknown) {
  if (value === undefined) {
    localStorage.removeItem(key);
    return;
  }
  sweepExpiredCache();
  writeCacheEntry(key, value, CACHE_EXPIRE_MS);
}

/** 读取缓存：不存在或已过期返回 undefined（过期时顺手删除） */
export function getCacheData<T = any>(key: string): T | undefined {
  const text = localStorage.getItem(key);
  if (!text) {
    return undefined;
  }
  try {
    const entry = JSON.parse(text) as CacheEntry<T>;
    if (!entry || entry.expireAt < Date.now()) {
      localStorage.removeItem(key);
      return undefined;
    }
    return entry.value;
  } catch {
    localStorage.removeItem(key);
    return undefined;
  }
}

/**
 * 设置页面追加标题
 *
 * @param title 追加标题，空值表示清除
 * @param fullPath 目标页面的完整路径（含 query）。
 *   传了就精确绑定到该页面；不传则留给下一次导航（10 秒内有效），首次取用时再绑定。
 */
export function setPendingExtraTitle(
  title: number | string | undefined,
  fullPath?: string,
) {
  const value = title === '' ? undefined : title;
  if (fullPath) {
    setCacheData(scopedKey(EXTRA_TITLE_SCOPE, fullPath), value);
    return;
  }
  const nextKey = `${CACHE_PREFIX}${EXTRA_TITLE_NEXT_KEY}`;
  if (value === undefined) {
    localStorage.removeItem(nextKey);
    return;
  }
  writeCacheEntry(nextKey, value, NEXT_TITLE_EXPIRE_MS);
}

/** 取指定页面的追加标题（刷新同一页面仍能取到，其他页面不会拿到） */
export function getPendingExtraTitle(fullPath: string): string | undefined {
  const bound = getCacheData<string>(scopedKey(EXTRA_TITLE_SCOPE, fullPath));
  if (bound !== undefined) {
    return String(bound);
  }
  // 没有精确绑定的标题时，把「下一次导航」的标题绑定到当前路径
  const nextKey = `${CACHE_PREFIX}${EXTRA_TITLE_NEXT_KEY}`;
  const next = getCacheData<string>(nextKey);
  if (next === undefined) {
    return undefined;
  }
  localStorage.removeItem(nextKey);
  setCacheData(scopedKey(EXTRA_TITLE_SCOPE, fullPath), next);
  return String(next);
}

/**
 * 暂存跳转页面要用的数据（不走 URL）
 *
 * 大数据（明细列表等）不适合拼进 query，按目标页面的完整路径缓存，
 * 任意业务都可以用：写入 setPendingData，目标页 getPendingData 读取。
 * 每次写入覆盖同一条，刷新页面仍可读取。
 *
 * @param data 要暂存的数据
 * @param fullPath 目标页面的完整路径（含 query），与读取时一致
 */
export function setPendingData(data?: Record<string, any>, fullPath?: string) {
  setCacheData(scopedKey(PENDING_DATA_SCOPE, fullPath ?? ''), data);
}

/** 读取暂存的数据（不清除，刷新后仍可再次读取） */
export function getPendingData(
  fullPath?: string,
): Record<string, any> | undefined {
  return getCacheData<Record<string, any>>(
    scopedKey(PENDING_DATA_SCOPE, fullPath ?? ''),
  );
}
