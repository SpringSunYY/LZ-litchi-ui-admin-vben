export { setupVbenForm } from './config';

export type {
  BaseFormComponentType,
  ExtendedFormApi,
  FormValues,
  VbenFormProps,
  FormSchema as VbenFormSchema,
} from './types';

export * from './use-vben-form';
// export { default as VbenForm } from './vben-key-message-form.vue';
export * as z from 'zod';
export { useFormValues } from 'vee-validate';
