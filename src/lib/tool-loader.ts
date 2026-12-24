import React, { type ComponentType, type LazyExoticComponent, type ReactNode } from 'react';
import type { ToolMeta } from '../types/tool';

type ToolModule = { default: ComponentType };

const toolModules = import.meta.glob<ToolModule>('../tools/*/*.tsx');
const lazyCache = new Map<string, LazyExoticComponent<ComponentType>>();

function MissingToolFallback({ tool }: { tool: ToolMeta }) {
  return React.createElement(
    'div',
    {
      className:
        'rounded-2xl border border-amber-300/60 bg-amber-50 p-6 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200',
    },
    React.createElement(
      'h2',
      { className: 'text-lg font-semibold' },
      `${tool.title} module not loaded`,
    ),
    React.createElement(
      'p',
      { className: 'mt-1 text-sm opacity-90' },
      `Expected tool component at src/tools/${tool.suite}/${tool.id}.tsx.`,
    ),
  );
}

export function getLazyToolComponent(tool: ToolMeta): LazyExoticComponent<ComponentType> {
  const key = `${tool.suite}/${tool.id}`;
  const existing = lazyCache.get(key);
  if (existing) {
    return existing;
  }

  const modulePath = `../tools/${tool.suite}/${tool.id}.tsx`;
  const loader = toolModules[modulePath];

  const lazyComp = React.lazy(async (): Promise<ToolModule> => {
    if (!loader) {
      return {
        default: () => React.createElement(MissingToolFallback, { tool }),
      };
    }
    return loader();
  });

  lazyCache.set(key, lazyComp);
  return lazyComp;
}

interface ErrorBoundaryProps {
  toolTitle: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ToolErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error while rendering tool.',
    };
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return React.createElement(
        'div',
        {
          className:
            'rounded-2xl border border-rose-300 bg-rose-50 p-6 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200',
        },
        React.createElement(
          'h2',
          { className: 'text-lg font-semibold' },
          `${this.props.toolTitle} encountered an error`,
        ),
        React.createElement(
          'p',
          { className: 'mt-1 text-sm opacity-90' },
          this.state.message,
        ),
        React.createElement(
          'button',
          {
            type: 'button',
            onClick: () => this.setState({ hasError: false, message: '' }),
            className:
              'mt-4 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700',
          },
          'Retry Tool',
        ),
      );
    }
    return this.props.children;
  }
}
