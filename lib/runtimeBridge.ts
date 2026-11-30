type SupabaseFactory = () => Promise<any>;
type JsonReader = (key: string) => unknown;
type JsonWriter = (key: string, value: unknown) => void;

const BRIDGE_KEY = "__sellnestServerRuntimeBridge";

interface BridgeState {
  getSupabaseClient?: SupabaseFactory;
  readJson?: JsonReader;
  writeJson?: JsonWriter;
}

function getBridgeState(): BridgeState {
  const g = globalThis as Record<string, any>;
  if (!g[BRIDGE_KEY]) {
    g[BRIDGE_KEY] = {};
  }
  return g[BRIDGE_KEY] as BridgeState;
}

export function registerServerRuntime(handlers: {
  getSupabaseClient: SupabaseFactory;
  readJson: JsonReader;
  writeJson: JsonWriter;
}) {
  const state = getBridgeState();
  state.getSupabaseClient = handlers.getSupabaseClient;
  state.readJson = handlers.readJson;
  state.writeJson = handlers.writeJson;
}

export async function getRegisteredServerSupabaseClient(): Promise<any | null> {
  const fn = getBridgeState().getSupabaseClient;
  if (!fn) return null;
  return fn();
}

export function readServerJsonFile<T>(key: string): T | undefined {
  const fn = getBridgeState().readJson;
  if (!fn) return undefined;
  return fn(key) as T | undefined;
}

export function writeServerJsonFile(key: string, value: unknown): void {
  const fn = getBridgeState().writeJson;
  if (!fn) return;
  fn(key, value);
}

