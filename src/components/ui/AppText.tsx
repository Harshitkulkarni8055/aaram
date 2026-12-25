import type { ComponentRef, Ref } from 'react';
import { Text, type TextProps } from 'react-native';
import type { Language } from '@/data/types';
import { color, noteType, type } from '@/theme';

type Props = TextProps & { variant?: keyof typeof type; tone?: keyof typeof color; ref?: Ref<ComponentRef<typeof Text>> };

export function AppText({ variant = 'body', tone = 'ink', style, ...rest }: Props) {
  return <Text {...rest} style={[type[variant], { color: color[tone] }, style]} />;
}

type NoteTextProps = TextProps & {
  text: string; language: Language; strong?: boolean; quoted?: boolean; highlight?: string;
};

// Note text exactly as recorded. The quotation marks are interface decoration.
export function NoteText({ text, language, strong, quoted, highlight, style, ...rest }: NoteTextProps) {
  const at = highlight ? text.indexOf(highlight) : -1;
  return (
    <Text
      {...rest}
      accessibilityLanguage={language}
      style={[noteType[language][strong ? 'strong' : 'regular'], { color: color.ink }, style]}
    >
      {quoted ? '“' : ''}
      {highlight && at >= 0 ? (
        <>
          {text.slice(0, at)}
          <Text style={{ backgroundColor: color.highlight }}>{highlight}</Text>
          {text.slice(at + highlight.length)}
        </>
      ) : text}
      {quoted ? '”' : ''}
    </Text>
  );
}
