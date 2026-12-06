import React from "react";
import { Text as RNText, type TextProps } from "react-native";
import { FONT_SANS } from "./theme";

/** React Native's Text with the preset's font (Inter) on web; a style's own fontFamily, such as monospace, still wins. */
export const Text = React.forwardRef<RNText, TextProps>(function Text(props, ref) {
  if (!FONT_SANS) return <RNText ref={ref} {...props} />;
  return <RNText ref={ref} {...props} style={[{ fontFamily: FONT_SANS }, props.style]} />;
});
