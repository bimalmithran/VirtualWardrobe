import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { colors, ui } from '../theme';

export interface PictureOption<K extends string> {
  key: K;
  label: string;
  hint?: string;
  image: ImageSourcePropType;
}

interface Props<K extends string> {
  options: PictureOption<K>[];
  selected: K | null;
  /** The option to mark as suggested, with `badge` as its mark. */
  suggested?: K | null;
  badge: string;
  onSelect: (key: K) => void;
}

/** Single-select cards that show what each choice looks like. */
export function PictureOptions<K extends string>({ options, selected, suggested, badge, onSelect }: Props<K>) {
  return (
    <View style={styles.grid}>
      {options.map((o) => {
        const active = o.key === selected;
        return (
          <Pressable
            key={o.key}
            onPress={() => onSelect(o.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={[o.label, o.hint, o.key === suggested ? badge : null].filter(Boolean).join('. ')}
            style={[styles.card, active && styles.active]}
          >
            <Image source={o.image} style={styles.image} resizeMode="contain" />
            <Text style={styles.label}>{o.label}</Text>
            {o.hint && <Text style={[ui.muted, styles.center]}>{o.hint}</Text>}
            {o.key === suggested && <Text style={styles.badge}>{badge}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  card: {
    width: '31%', flexGrow: 1, maxWidth: '48%', alignItems: 'center', gap: 4, padding: 8,
    backgroundColor: colors.surface, borderRadius: 16, borderWidth: 2, borderColor: colors.border,
  },
  active: { borderColor: colors.accent },
  image: { width: '100%', height: 130 },
  label: { ...ui.body, fontWeight: '600', textAlign: 'center' },
  center: { textAlign: 'center' },
  badge: {
    fontSize: 11, fontWeight: '700', color: colors.accentText, backgroundColor: colors.accent,
    borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden', textAlign: 'center',
  },
});
