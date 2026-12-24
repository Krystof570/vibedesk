type DesktopProviderResult = {
  models: number;
  free: number;
  note?: string;
  stored: boolean;
};

export type DesktopProject = {
  name: string;
  archive: Uint8Array<ArrayBuffer>;
  count: number;
  skipped: number;
  git?: string[];
};

export type AgentHandoff = { name: string; detected?: boolean; url: string };

export type DesktopPlatform = {
  codexStatus: () => Promise<{ installed: boolean; chatgpt: boolean }>;
  testCodex: () => Promise<string>;
  askCodex: (prompt: string) => Promise<string>;
  cancelCodex: () => Promise<void>;
  progress: (callback: (phase: string) => void) => () => void;
  info: () => Promise<{ vaultReady: boolean; vaultError: string; platform: string }>;
  openProject: () => Promise<DesktopProject | null>;
  connectProvider: (name: string, value: { key: string; account?: string; resource?: string }) => Promise<DesktopProviderResult>;
  disconnectProvider: (name: string) => Promise<{ ok: true; stored: boolean }>;
  agentStatus: () => Promise<AgentHandoff[]>;
  copyHandoff: (prompt: string) => Promise<void>;
};

declare global {
  interface Window { vibeDeskDesktop?: DesktopPlatform }
}

export function desktopPlatform() {
  return typeof window === "undefined" ? undefined : window.vibeDeskDesktop;
}
