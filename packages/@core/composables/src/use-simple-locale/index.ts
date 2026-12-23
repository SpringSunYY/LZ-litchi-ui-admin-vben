import { computed, ref } from 'vue';

import { createSharedComposable } from '@vueuse/core';

/**
 * Simple i18n implementation
 *
 * @core 包不能依赖 @vben/locales（分层限制），因此这里维护一份轻量的
 * 平键消息表。消息由 @vben/locales 在语言加载/切换后通过 setSimpleLocale
 * 同步过来，保证翻译来源统一（本地 JSON + 后端远程消息）。
 */
export const useSimpleLocale = createSharedComposable(() => {
  const currentLocale = ref('en-US');

  const messages = ref<Record<string, string>>({});

  const setSimpleLocale = (
    locale: string,
    localeMessages?: Record<string, string>,
  ) => {
    currentLocale.value = locale;
    if (localeMessages) {
      messages.value = localeMessages;
    }
  };

  const $t = computed(() => {
    const localeMessages = messages.value;
    return (key: string) => localeMessages[key] ?? key;
  });

  return {
    $t,
    currentLocale,
    setSimpleLocale,
  };
});
