import React from 'react';
import { Text, TextStyle } from 'react-native';
import { fonts } from '@/src/theme';

/**
 * Lightweight inline markdown renderer that handles **bold** segments.
 * Everything else is rendered as plain text — no headings, lists, etc.
 * Preserves the caller's paragraph/line layout via <Text> parent.
 */
export function RichText({ text, style }: { text: string; style?: TextStyle | TextStyle[] }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text style={style}>
      {parts.map((p, i) => {
        if (p.startsWith('**') && p.endsWith('**')) {
          return (
            <Text key={i} style={{ fontFamily: fonts.sansSemi }}>
              {p.slice(2, -2)}
            </Text>
          );
        }
        return <Text key={i}>{p}</Text>;
      })}
    </Text>
  );
}

/** Strip any residual markdown asterisks for a purely conversational look. */
export function stripMd(s: string) {
  return s.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');
}
