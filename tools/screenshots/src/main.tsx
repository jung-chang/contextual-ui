import "@fontsource-variable/inter";
import type { PluginTheme } from "@getpaseo/plugin";
import React from "react";
import { createRoot } from "react-dom/client";
import { Text, View } from "react-native";
import { GalleryScreen } from "../../../client/gallery";
import { SpecBlockView } from "../../../client/live-ui";
import { SPECS } from "./specs";

const params = new URLSearchParams(location.search);
const dark = params.get("theme") === "dark";

// Paseo's own light/dark surfaces; Contextual UI maps them onto the shadcn preset.
const theme: PluginTheme = {
  colors: dark
    ? { surface0: "#0a0a0a", surface1: "#141414", surface2: "#1f1f1f", border: "#2a2a2a", foreground: "#fafafa", foregroundMuted: "#a1a1a1", accent: "#22c55e", accentForeground: "#0a0a0a", statusSuccess: "#22c55e", statusWarning: "#f59e0b", statusDanger: "#ef4444" }
    : { surface0: "#ffffff", surface1: "#fafafa", surface2: "#f4f4f5", border: "#e4e4e7", foreground: "#09090b", foregroundMuted: "#71717a", accent: "#16a34a", accentForeground: "#ffffff", statusSuccess: "#16a34a", statusWarning: "#d97706", statusDanger: "#dc2626" },
};
document.body.style.background = theme.colors.surface0;

function Chat({ name }: { name: string }) {
  const spec = SPECS[name];
  if (!spec) return <Text>Unknown spec {name}</Text>;
  return (
    <View style={{ width: "100%", maxWidth: 760, alignSelf: "center", paddingHorizontal: 24, paddingVertical: 28, gap: 14 }}>
      {spec.ask ? (
        <View style={{ alignSelf: "flex-end", maxWidth: "80%", backgroundColor: dark ? "#262626" : "#f5f5f5", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9 }}>
          <Text style={{ color: theme.colors.foreground, fontSize: 14, lineHeight: 21, fontFamily: "Inter, ui-sans-serif, system-ui" }}>{spec.ask}</Text>
        </View>
      ) : null}
      <Text style={{ color: theme.colors.foreground, fontSize: 15, lineHeight: 24, fontFamily: "Inter, ui-sans-serif, system-ui" }}>{spec.answer}</Text>
      <SpecBlockView
        code={spec.code}
        complete
        stateKey={`shot:${name}`}
        scope="gallery"
        send={async () => undefined}
        openFile={null}
        playAudio={null}
        theme={theme}
        compact={false}
        platform="web"
      />
    </View>
  );
}

function App() {
  const view = params.get("view") ?? "chat";
  if (view === "gallery") {
    return (
      <GalleryScreen
        {...({
          theme,
          layout: { compact: false, platform: "web" },
          params: { component: params.get("component") ?? undefined },
        } as never)}
        playAudio={null}
      />
    );
  }
  return <Chat name={params.get("spec") ?? "dashboard"} />;
}

createRoot(document.getElementById("root")!).render(<App />);
