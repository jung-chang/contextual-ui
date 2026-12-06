// Stand-ins for the UI Paseo's app injects into plugins (the published module is empty).
import * as Lucide from "lucide-react";
import React from "react";
import { ScrollView as RNScrollView, Text, TextInput as RNTextInput, View } from "react-native";

function pascal(name: string): string {
  return name.replace(/(^|[-_ ])(\w)/g, (_, __, c: string) => c.toUpperCase());
}

export function Icon({ name, size = 16, color }: { name?: string; size?: number; color?: string }) {
  const lib = Lucide as unknown as Record<string, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>>;
  const Comp = (name && (lib[pascal(name)] ?? lib[`${pascal(name)}Icon`])) || lib.Circle;
  return <Comp size={size} color={color} strokeWidth={2} />;
}

export const TextInput = RNTextInput;
export const ScrollView = RNScrollView;
export const FlatList = () => null;

function ModalImpl({ open, title, children }: { open: boolean; title: string; children: React.ReactNode; onOpenChange(o: boolean): void }) {
  if (!open) return null;
  return (
    <View style={{ position: "fixed" as never, inset: 0, backgroundColor: "rgba(0,0,0,.4)", alignItems: "center", justifyContent: "center" } as never}>
      <View style={{ backgroundColor: "#fff", borderRadius: 12, padding: 16, maxWidth: 900, width: "90%" }}>
        <Text style={{ fontWeight: "600", marginBottom: 8 }}>{title}</Text>
        {children}
      </View>
    </View>
  );
}
export const Modal = Object.assign(ModalImpl, { Content: ({ children }: { children: React.ReactNode }) => <View>{children}</View> });

export function useToast() {
  return { show: (m: string) => console.log("toast", m), error: (m: string) => console.log("toast error", m) };
}
export async function copyText(text: string) {
  await navigator.clipboard?.writeText(text).catch(() => undefined);
}
export function useRevealedText(text: string) {
  return text;
}
export function StreamedText({ text, ...rest }: { text: string }) {
  return <Text {...rest}>{text}</Text>;
}
export function Markdown({ children }: { children: string }) {
  return <Text style={{ fontSize: 15, lineHeight: 24, color: "#0a0a0a", fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" }}>{children}</Text>;
}
export function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Text href={href} {...({} as object)}>{children}</Text>;
}
export function SidebarRow({ label }: { label: string }) {
  return <Text>{label}</Text>;
}
const Passthrough = ({ children }: { children?: React.ReactNode }) => <View>{children}</View>;
export const SettingsGroup = Passthrough;
export const SettingsSection = Passthrough;
export const SettingsCard = Passthrough;
export const SettingsRow = Passthrough;
export const SettingsSwitch = Passthrough;
export const SettingsSelect = Passthrough;
export const SettingsInput = Passthrough;
export const SettingsAction = Passthrough;
