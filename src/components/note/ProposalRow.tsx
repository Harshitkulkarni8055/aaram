import { Check, X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { AppText, Card, CategoryChip, CategoryPicker, kindOf, NoteText, PrimaryButton, SecondaryButton, StatusPill } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Category, Decision, Language, Proposal } from '@/data/types';
import { color, space, tap } from '@/theme';

type Props = {
  proposal: Proposal; language: Language; onDecide: (status: Decision) => void; onCategory: (category: Category) => void;
};

export function ProposalRow({ proposal, language, onDecide, onCategory }: Props) {
  const { status, category, needsManualCategory } = proposal;
  const kind = kindOf(status);
  const byHand = !language.startsWith('en');
  // The chosen answer is filled and ticked. Tapping it again returns the item to pending.
  const answer = (value: 'accepted' | 'rejected', label: string, icon: typeof Check, disabled = false) => {
    const on = status === value;
    const Button = on ? PrimaryButton : SecondaryButton;
    return (
      <Button
        label={label}
        icon={on ? icon : undefined}
        selected={on}
        disabled={disabled}
        height={tap.min}
        style={styles.flex}
        onPress={() => onDecide(on ? 'pending' : value)}
      />
    );
  };
  return (
    <Card style={[styles.card, status === 'pending' && styles.pending]}>
      <View style={styles.wrap}>
        <CategoryChip category={category} needsCategory={needsManualCategory} />
        <StatusPill kind={kind} label={copy.status[kind]} />
      </View>
      <NoteText strong quoted text={proposal.text} language={language} />
      {category === 'medication' ? <AppText tone="muted">{copy.dosing}</AppText> : null}
      {byHand ? (
        <>
          <AppText variant="bodyStrong">{copy.common.chooseCategory}</AppText>
          <CategoryPicker value={needsManualCategory ? null : category} onChange={onCategory} />
        </>
      ) : null}
      <View style={styles.buttons}>
        {answer('rejected', copy.common.notCorrect, X)}
        {answer('accepted', copy.common.confirm, Check, needsManualCategory)}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  pending: { backgroundColor: color.pendingBg },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  buttons: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1, paddingHorizontal: space.sm },
});
