import { Linking, StyleSheet } from 'react-native';
import { Phone } from '@/components/icons';
import { AppText, Card, SecondaryButton, SectionTitle } from '@/components/ui';
import { copy } from '@/constants/copy';
import { firstName } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { showToast } from '@/store/useToast';
import { space } from '@/theme';

const t = copy.contact;

export function FirstContactCard({ patientId }: { patientId: string }) {
  const contact = useAppStore((s) => s.contacts[patientId]);
  const call = () => {
    Linking.openURL(`tel:${contact.phone.replace(/[ -]/g, '')}`).catch(() => showToast(t.callFailed));
  };
  return (
    <Card style={styles.card}>
      <SectionTitle>{t.title}</SectionTitle>
      {contact ? (
        <>
          <AppText variant="heading">{contact.name}</AppText>
          <AppText>{contact.relationship} · {contact.phone}</AppText>
          <SecondaryButton icon={Phone} label={t.call(firstName(contact.name))} onPress={call} />
        </>
      ) : <AppText tone="muted">{t.none}</AppText>}
    </Card>
  );
}

const styles = StyleSheet.create({ card: { gap: space.sm } });
