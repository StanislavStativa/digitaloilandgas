/**
 * Field components of '@sitecore-content-sdk/nextjs' for tests that render page fields
 * (the global mock in jest.setup.js has no Image or DateField). Use with:
 *   jest.mock('@sitecore-content-sdk/nextjs', () => jest.requireActual('../../mocks/contentSdkFields'));
 */
import { ReactNode } from 'react';

type FieldProps = { field?: { value?: unknown }; tag?: string; [key: string]: unknown };

export const Text = ({ field, tag, ...props }: FieldProps) => {
  const Tag = (tag || 'span') as 'span';
  const value = field?.value;
  return <Tag {...props}>{typeof value === 'string' || typeof value === 'number' ? value : ''}</Tag>;
};

export const RichText = ({ field, tag, ...props }: FieldProps) => {
  const Tag = (tag || 'div') as 'div';
  return <Tag {...props} dangerouslySetInnerHTML={{ __html: String(field?.value ?? '') }} />;
};

export const DateField = ({ field, render }: FieldProps & { render?: (date: Date | null) => ReactNode }) => (
  <span data-testid="date-field">{render ? render(field?.value ? new Date(String(field.value)) : null) : String(field?.value ?? '')}</span>
);

export const Image = ({ field, ...props }: { field?: { value?: { src?: string } }; [key: string]: unknown }) =>
  // eslint-disable-next-line @next/next/no-img-element
  field?.value?.src ? <img src={field.value.src} {...props} /> : null;

export const AppPlaceholder = ({ name }: { name: string }) => <div data-testid="placeholder" data-name={name} />;
