<script lang="ts" setup>
import { ref } from 'vue';

import { DocAlert, Page } from '@vben/common-ui';

import { Tabs } from 'ant-design-vue';

import { $t } from '#/locales';

import ChatConversationList from './modules/conversation-list.vue';
import ChatMessageList from './modules/message-list.vue';

const activeTabName = ref('conversation');
</script>

<template>
  <Page auto-content-height>
    <template #doc>
      <DocAlert title="AI 对话聊天" url="https://doc.iocoder.cn/ai/chat/" />
    </template>

    <Tabs v-model:active-key="activeTabName" class="chat-manager-tabs">
      <Tabs.TabPane :tab="$t('ai.chat.conversation.list')" key="conversation">
        <ChatConversationList />
      </Tabs.TabPane>
      <Tabs.TabPane :tab="$t('ai.chat.message.list')" key="message">
        <ChatMessageList />
      </Tabs.TabPane>
    </Tabs>
  </Page>
</template>

<style lang="scss" scoped>
.chat-manager-tabs {
  display: flex;
  flex-direction: column;
  height: 100%;

  :deep(.ant-tabs-content-holder) {
    flex: 1;
    min-height: 0;
  }

  :deep(.ant-tabs-content) {
    height: 100%;
  }

  :deep(.ant-tabs-tabpane) {
    height: 100%;
  }
}
</style>
