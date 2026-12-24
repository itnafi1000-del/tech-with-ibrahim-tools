export type ToolSuiteId =
  | 'studio'
  | 'text'
  | 'pdf'
  | 'image'
  | 'documents'
  | 'cards'
  | 'bd'
  | 'utils';

export type ExecutionMode = 'offline' | 'hybrid' | 'online';

export interface ToolSuiteMeta {
  id: ToolSuiteId;
  title: string;
  description: string;
  icon: string;
  accentColor: string;
}

export interface ToolMeta {
  id: string;
  slug: string; // matches URL `/tools/:slug` and component path `src/tools/<suite>/<id>.tsx`
  title: string;
  description: string;
  suite: ToolSuiteId;
  executionMode: ExecutionMode;
  keywords: string[];
  icon: string;
  pinDefault?: boolean; // default F1-F8 Shop Mode pin
  requiresWasmPack?: boolean;
}
