import { usePathname, useRouter } from 'expo-router';
import { ClipboardList, Ellipsis, House, UsersRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { copy } from '@/constants/copy';
import { haptics } from '@/lib/haptics';
import { useAttention } from '@/store/selectors';
import { type TabHref, useTabReselect } from '@/store/useTabReselect';
import { TabItem } from './TabItem';

export function TabRow() {
  const router = useRouter();
  const pathname = usePathname();
  const attention = useAttention().length;
  const active = pathname.startsWith('/patient/') ? '/patients' : pathname;

  const go = (href: TabHref) => {
    haptics.select();
    if (pathname === href) {
      useTabReselect.getState().reselect(href);
      return;
    }
    if (router.canDismiss()) router.dismissTo(href);
    else router.navigate(href);
  };

  return (
    <View style={styles.row} accessibilityRole="tablist">
      <TabItem
        label={copy.nav.home}
        a11yLabel={attention > 0 ? copy.nav.homeAttention(attention) : copy.nav.home}
        icon={House}
        badge={attention}
        active={active === '/'}
        onPress={() => go('/')}
      />
      <TabItem label={copy.nav.patientsLabel} a11yLabel={copy.nav.patients} icon={UsersRound} active={active === '/patients'} onPress={() => go('/patients')} />
      <TabItem label={copy.nav.logLabel} a11yLabel={copy.nav.log} icon={ClipboardList} active={active === '/log'} onPress={() => go('/log')} />
      <TabItem label={copy.nav.more} a11yLabel={copy.nav.more} icon={Ellipsis} active={active === '/more'} onPress={() => go('/more')} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', paddingHorizontal: 4, paddingVertical: 6 },
});
