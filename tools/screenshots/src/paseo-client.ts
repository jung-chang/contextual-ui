// Stand-ins for @getpaseo/plugin/client: RPCs go to the dev server, which answers them with the plugin's own server code.
import { useCallback } from "react";

export function useRpc(contract: { name: string }) {
  return useCallback(
    async (input: unknown) => {
      const res = await fetch(`/rpc/${contract.name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input ?? {}) });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    [contract.name],
  );
}
export function usePaseo() {
  return { agents: { ref: () => ({ send: async (t: string) => console.log("send", t) }) } };
}
export async function openExternalUrl(url: string) {
  console.log("open", url);
}
export function useSettings() {
  return { status: "ready", values: { autoInstructions: true, webLookups: false, extraFolders: "" }, revision: 1, save: async () => undefined };
}
export function useAgent() {
  return null;
}
export function useWorkspace() {
  return null;
}
export function useTabState<T>(_: string, initial: T) {
  return [initial, () => undefined] as const;
}
export function useTranslation() {
  return { t: (s: string) => s };
}
export function defineTranslations<T>(t: T) {
  return t;
}
