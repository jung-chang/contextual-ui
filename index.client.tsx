import type { PluginClientContext } from "@getpaseo/plugin/client";
import React from "react";
import { buildFullInstructions } from "./shared/instructions";
import {
  appendDemoRpc,
  genuiBlockDataSchema,
  genuiTextDataSchema,
} from "./shared/rpc";
import {
  GENUI_BLOCK_KIND,
  GENUI_TEXT_KIND,
  splitTimelineMessage,
} from "./shared/segment";
import {
  GalleryScreen,
  GallerySidebarItem,
  GalleryWorkspacePanel,
} from "./client/gallery";
import { TimelineBlockItem, TimelineTextItem } from "./client/live-ui";
import { registerQueuePills } from "./client/queue-pill";
import { GenUiSettingsScreen } from "./client/settings";

export default function contribute(client: PluginClientContext) {
  const playAudio = async (dataUrl: string) => {
    const comma = dataUrl.indexOf(",");
    if (comma === -1) return;
    const header = dataUrl.slice(0, comma);
    const mimeMatch = /^data:([^;]+);base64$/i.exec(header);
    const mimeType = mimeMatch?.[1] ?? "audio/wav";
    const base64 = dataUrl.slice(comma + 1);
    await client.playAudio({ base64, mimeType });
  };

  const removeQueuePills = registerQueuePills(client);

  client.addTimelineTransformer({
    id: "genui-assistant",
    query: { itemType: "assistant_message" },
    transform({ item, phase }) {
      return splitTimelineMessage(item.text, phase, item.messageId);
    },
  });

  client.addTimelineRenderer({
    kind: GENUI_BLOCK_KIND,
    version: 1,
    schema: genuiBlockDataSchema,
    Component: (props) => <TimelineBlockItem {...props} playAudio={playAudio} />,
  });

  client.addTimelineRenderer({
    kind: GENUI_TEXT_KIND,
    version: 1,
    schema: genuiTextDataSchema,
    Component: TimelineTextItem,
  });

  client.addScreen({
    id: "gallery",
    title: "Contextual UI Gallery",
    Component: (props) => <GalleryScreen {...props} playAudio={playAudio} />,
  });

  client.addSidebarHeaderItem({
    id: "gallery",
    title: "Contextual UI Gallery",
    Component: GallerySidebarItem,
  });

  client.addWorkspacePanel({
    id: "gallery",
    title: "Contextual UI Gallery",
    icon: "LayoutGrid",
    context: "workspace",
    locations: ["workspace", "explorer"],
    Component: (props) => <GalleryWorkspacePanel {...props} playAudio={playAudio} />,
  });

  client.addSettingsScreen({
    id: "preferences",
    title: "Contextual UI",
    icon: "LayoutGrid",
    Component: GenUiSettingsScreen,
  });

  client.addSlashCommand({
    name: "contextual-ui",
    description: "Teach this agent Contextual UI: charts, claims, assumptions and more",
    argumentHint: "[prompt]",
    context: "agent",
    async onSubmit({ args, paseo, agent }) {
      const prompt = args.trim()
        ? `${buildFullInstructions(true)}\n\n${args.trim()}`
        : `${buildFullInstructions(true)}\n\nAcknowledge briefly and use \`\`\`ui blocks in your replies from now on.`;
      await paseo.agents.ref(agent.id).send(prompt);
    },
  });

  client.addSlashCommand({
    name: "contextual-ui-demo",
    description: "Insert a live interactive Contextual UI block into this chat",
    argumentHint: "[ComponentName]",
    context: "agent",
    async onSubmit({ args, rpc, agent }) {
      await rpc(appendDemoRpc, {
        agentId: agent.id,
        ...(args.trim() ? { component: args.trim() } : {}),
      });
    },
  });

  client.addSlashCommand({
    name: "contextual-ui-gallery",
    description: "Open the Contextual UI Gallery (92 components, 180+ examples)",
    argumentHint: "",
    context: "workspace",
    onSubmit({ openScreen }) {
      openScreen({ screenId: "gallery" });
    },
  });

  client.addCommandCenterItem({
    id: "open-gallery",
    title: "Contextual UI: Open Component Gallery",
    icon: "LayoutGrid",
    keywords: ["contextual-ui", "genui", "gallery", "charts", "diagrams", "ui"],
    context: "global",
    onSelect({ openScreen }) {
      openScreen({ screenId: "gallery" });
    },
  });

  client.addCommandCenterItem({
    id: "open-workspace-gallery",
    title: "Contextual UI: Open Gallery Panel in Workspace",
    icon: "LayoutGrid",
    keywords: ["contextual-ui", "genui", "panel", "playground"],
    context: "workspace",
    onSelect({ openPanel }) {
      openPanel("gallery");
    },
  });

  client.addCommandCenterItem({
    id: "insert-demo",
    title: "Contextual UI: Insert Interactive Demo Block",
    icon: "Sparkles",
    keywords: ["contextual-ui", "genui", "demo", "ui"],
    context: "agent",
    async onSelect({ rpc, agent }) {
      await rpc(appendDemoRpc, { agentId: agent.id });
    },
  });

  client.addCommandCenterItem({
    id: "open-settings",
    title: "Contextual UI: Open Settings",
    icon: "Settings",
    keywords: ["contextual-ui", "genui", "settings", "web lookups"],
    context: "global",
    onSelect({ openSettings }) {
      openSettings("preferences");
    },
  });

  return () => {
    removeQueuePills();
  };
}
