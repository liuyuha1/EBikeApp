import { Platform, Text as NativeText, type TextProps } from 'react-native';

export const iosFont = Platform.select({
  ios: undefined,
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang SC", "Hiragino Sans GB", sans-serif',
  default: undefined,
});

export function Text({ style, ...props }: TextProps) {
  return <NativeText {...props} style={iosFont ? [{ fontFamily: iosFont }, style] : style} />;
}
