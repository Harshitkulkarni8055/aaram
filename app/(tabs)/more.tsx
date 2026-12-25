import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { type ComponentRef, type ReactNode, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useNavInset } from '@/components/nav/useNavInset';
import { AppText, AskSheet, Avatar, BottomSheet, Card, cardStyle, Chevron, Press, Screen, SectionTitle } from '@/components/ui';
import { copy, languageNameEnglish } from '@/constants/copy';
import type { Nurse } from '@/data/types';
import { firstName } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useOnTabReselect } from '@/store/useTabReselect';
import { showToast } from '@/store/useToast';
import { color, space } from '@/theme';

const spoken = (n: Nurse) => n.languages.map((l) => languageNameEnglish[l]).join(', ');

export default function More() {
  const router = useRouter();
  const nurse = useCurrentNurse();
  const nurses = useAppStore((s) => s.nurses);
  const notes = useAppStore((s) => s.notes);
  const offline = useAppStore((s) => s.offline);
  const { setOffline, switchNurse, resetData } = useAppStore.getState();
  const [picking, setPicking] = useState(false);
  const [resetting, setResetting] = useState(false);
  const inset = useNavInset();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useOnTabReselect('/more', () => scroll.current?.scrollTo({ y: 0 }));
  const local = notes.filter((n) => n.syncStatus === 'local').length;

  const toggleOffline = (on: boolean) => {
    setOffline(on);
    if (!on && local > 0) showToast(copy.more.synced(local));
  };

  return (
    <Screen>
      <ScrollView ref={scroll} contentContainerStyle={[styles.list, { paddingBottom: inset }]}>
        <AppText variant="title" accessibilityRole="header">{copy.more.title}</AppText>
        <Press onPress={() => router.push('/profile')} style={[cardStyle(), styles.row]}>
          <Avatar name={nurse.name} size={48} />
          <View style={styles.flex}>
            <AppText variant="heading">{firstName(nurse.name)}</AppText>
            <AppText tone="muted">{spoken(nurse)}</AppText>
          </View>
          <Chevron />
        </Press>

        <View style={styles.section}>
          <SectionTitle>{copy.more.shift}</SectionTitle>
          <Card style={styles.rows}>
            <Row label={copy.handover.action} onPress={() => router.push('/handover')} end={<Chevron />} />
          </Card>
        </View>

        <View style={styles.section}>
          <SectionTitle>{copy.more.sync}</SectionTitle>
          <Card>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{copy.more.offline}</AppText>
                <AppText tone="muted">{offline ? copy.more.offlineOn : copy.more.offlineOff}</AppText>
              </View>
              <View style={styles.switch}>
                <Switch
                  value={offline}
                  onValueChange={toggleOffline}
                  accessibilityRole="switch"
                  accessibilityLabel={copy.more.offline}
                  accessibilityState={{ checked: offline }}
                  trackColor={{ true: color.slate600, false: color.border }}
                  thumbColor={color.surface}
                />
              </View>
            </View>
            <AppText tone="muted">{copy.home.sync(local, notes.length - local)}</AppText>
          </Card>
        </View>

        <View style={styles.section}>
          <SectionTitle>{copy.more.tools}</SectionTitle>
          <Card style={styles.rows}>
            <Row label={copy.more.switchNurse} onPress={() => setPicking(true)} end={<Chevron />} />
            <View style={styles.line} />
            <Row label={copy.more.audit} onPress={() => router.push('/audit')} end={<Chevron />} />
            <View style={styles.line} />
            <Row label={copy.more.reset} hint={copy.more.resetHint} tone="critical" onPress={() => setResetting(true)} />
          </Card>
        </View>
        <View>
          <AppText variant="caption" tone="muted">{copy.banner}</AppText>
          <AppText variant="caption" tone="muted">{copy.more.version(Constants.expoConfig?.version ?? '')}</AppText>
        </View>
      </ScrollView>

      <BottomSheet visible={picking} title={copy.more.switchNurse} onClose={() => setPicking(false)}>
        {nurses.map((n) => {
          const on = n.id === nurse.id;
          return (
            <Press
              key={n.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${n.name}, ${spoken(n)}`}
              style={styles.row}
              onPress={() => {
                haptics.select();
                switchNurse(n.id);
                setPicking(false);
                showToast(copy.more.viewing(firstName(n.name)));
              }}
            >
              <Avatar name={n.name} size={48} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{n.name}</AppText>
                <AppText tone="muted">{spoken(n)}</AppText>
              </View>
              {on ? <Check size={24} strokeWidth={2} color={color.brand700} /> : null}
            </Press>
          );
        })}
      </BottomSheet>
      <AskSheet
        visible={resetting}
        title={copy.more.resetTitle}
        body={copy.more.resetBody}
        keepLabel={copy.common.cancel}
        actionLabel={copy.more.resetConfirm}
        onKeep={() => setResetting(false)}
        onAction={() => { setResetting(false); resetData(); showToast(copy.more.resetDone); }}
      />
    </Screen>
  );
}

type RowProps = { label: string; onPress: () => void; hint?: string; tone?: 'ink' | 'critical'; end?: ReactNode };

function Row({ label, onPress, hint, tone = 'ink', end }: RowProps) {
  return (
    <Press onPress={onPress} accessibilityLabel={label} accessibilityHint={hint} style={styles.row}>
      <AppText variant="bodyStrong" tone={tone} style={styles.flex}>{label}</AppText>
      {end}
    </Press>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, gap: space.xxl },
  section: { gap: space.sm },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md },
  rows: { paddingVertical: space.xs },
  flex: { flex: 1 },
  switch: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' },
  line: { height: 1, backgroundColor: color.border },
});
