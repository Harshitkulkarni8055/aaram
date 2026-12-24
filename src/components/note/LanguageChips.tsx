import { StyleSheet, View } from 'react-native';
import { ChoiceChips } from '@/components/ui';
import { copy, languageName, languages } from '@/constants/copy';
import type { Language } from '@/data/types';
import { space } from '@/theme';

type Props = { value: Language; onChange: (l: Language) => void; disabled?: boolean };

export function LanguageChips({ value, onChange, disabled }: Props) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={copy.note.language}>
      <ChoiceChips options={languages.map((l) => ({ value: l, label: languageName[l] }))} value={value} onChange={onChange} disabled={disabled} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' } });
