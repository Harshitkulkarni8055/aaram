import { useState } from 'react';
import { SERVER } from '@/api/client';
import { StyleSheet, View } from 'react-native';
import { AppText, NoteText, TextButton } from '@/components/ui';
import { copy, languageNameEnglish } from '@/constants/copy';
import type { Note } from '@/data/types';
import { translateNote } from '@/lib/translate';
import { useCurrentNurse } from '@/store/selectors';
import { space } from '@/theme';

// Offers a note in the reader's preferred language. The original always stays above it, unchanged.
export function NoteTranslation({ note }: { note: Note }) {
  const target = useCurrentNurse().languages[0];
  // With a server there is no translation yet, and Ask answers in the reader's language.
  return SERVER || note.language === target ? null : <Switcher key={target} note={note} target={target} />;
}

function Switcher({ note, target }: { note: Note; target: Note['language'] }) {
  const [shown, setShown] = useState<{ text: string | null } | null>(null);
  const name = languageNameEnglish[target];
  const toggle = async () => {
    if (shown) setShown(null);
    else setShown({ text: await translateNote(note.originalText, note.language, target) });
  };
  return (
    <View>
      <TextButton small label={shown ? copy.note.hideTranslation : copy.note.translate(name)} onPress={toggle} style={styles.button} />
      {shown ? (
        <View accessibilityLiveRegion="polite">
          {shown.text
            ? <NoteText text={shown.text} language={target} />
            : <AppText variant="caption" tone="muted">{copy.note.translateOff(name)}</AppText>}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ button: { alignSelf: 'flex-start', marginLeft: -space.xs } });
