import { Check, ChevronDown, Search, X } from 'lucide-react-native';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { radius, space, touch, Txt, useTheme, type Attraction } from '@citypulse/shared';

const LIST_ID = 'book-place-list';
const optId = (id: string) => `book-place-opt-${id}`;

/** Lower-case, accent-free text for matching ("Shanghumukham" matches "shangu"). */
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/** Places whose name, category or verified tags contain every typed word. */
export function matchPlaces(places: Attraction[], query: string): Attraction[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return places;
  return places.filter((a) => {
    const hay = norm([a.name, a.category, ...(a.tags ?? []).map((t) => t.label)].join(' '));
    return words.every((w) => hay.includes(w));
  });
}

/**
 * Step 1 of booking: a search box with a dropdown of matching places (a combobox).
 * Type to filter by name, category or style; arrow keys move, Enter picks, Escape closes.
 */
export function PlacePicker({ places, value, onChange, labelledBy }: { places: Attraction[]; value: string | null; onChange: (id: string) => void; labelledBy?: string }) {
  const { colors } = useTheme();
  const selected = places.find((a) => a.id === value) ?? null;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const shown = useMemo(() => matchPlaces(places, query), [places, query]);
  const activeItem = open ? shown[Math.min(active, shown.length - 1)] : undefined;

  const pick = (a: Attraction) => {
    onChange(a.id);
    setQuery('');
    setOpen(false);
  };

  const onKey = (e: { nativeEvent: { key: string }; preventDefault: () => void }) => {
    const key = e.nativeEvent.key;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return setOpen(true);
      const n = shown.length;
      if (n) setActive((i) => (Math.min(i, n - 1) + (key === 'ArrowDown' ? 1 : n - 1)) % n);
    } else if (key === 'Enter') {
      if (open && activeItem) {
        e.preventDefault();
        pick(activeItem);
      }
    } else if (key === 'Escape') {
      if (open) {
        e.preventDefault();
        setOpen(false);
        setQuery('');
      }
    }
  };

  return (
    <View style={{ position: 'relative', zIndex: 30 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[2],
          minHeight: 48,
          paddingLeft: space[4],
          paddingRight: space[1],
          borderRadius: radius.control,
          borderWidth: 1,
          borderColor: open ? colors.accent : colors.borderStrong,
          backgroundColor: colors.surfaceMuted,
        }}
      >
        <Search size={18} color={colors.textMuted} aria-hidden />
        <TextInput
          ref={input}
          value={open ? query : (selected?.name ?? query)}
          onChangeText={(t) => {
            setQuery(t);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => {
            setQuery('');
            setActive(Math.max(0, selected ? places.findIndex((a) => a.id === selected.id) : 0));
            setOpen(true);
          }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Search places, e.g. palace or beach"
          placeholderTextColor={colors.textSubtle}
          accessibilityLabel="Place"
          {...({
            role: 'combobox',
            'aria-labelledby': labelledBy,
            'aria-expanded': open,
            'aria-controls': LIST_ID,
            'aria-autocomplete': 'list',
            'aria-activedescendant': activeItem ? optId(activeItem.id) : undefined,
          } as object)}
          onKeyPress={onKey as never}
          autoCorrect={false}
          autoCapitalize="none"
          style={{ flex: 1, minHeight: 46, color: colors.text, fontSize: 16, outlineStyle: 'none' } as object}
        />
        {selected && !open ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear place" onPress={() => { onChange(''); input.current?.focus(); }} style={{ width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' }}>
            <X size={18} color={colors.textMuted} aria-hidden />
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={open ? 'Close the list' : 'Show all places'} onPress={() => (open ? setOpen(false) : input.current?.focus())} style={{ width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' }}>
            <ChevronDown size={18} color={colors.textMuted} aria-hidden style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
          </Pressable>
        )}
      </View>

      {open && (
        <View
          nativeID={LIST_ID}
          {...({ role: 'listbox', 'aria-label': 'Places', dataSet: { popover: 'true' } } as object)}
          style={{
            position: 'absolute',
            top: 52,
            left: 0,
            right: 0,
            maxHeight: 296,
            borderRadius: radius.control,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
            overflow: 'hidden',
            boxShadow: '0 12px 32px rgba(0,0,0,0.25)',
          } as object}
        >
          {shown.length === 0 ? (
            <View style={{ padding: space[4] }}>
              <Txt tone="muted">No place matches “{query.trim()}”.</Txt>
            </View>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled">
              {shown.map((a, i) => {
                const on = a.id === value;
                const hot = activeItem?.id === a.id;
                return (
                  <Pressable
                    key={a.id}
                    nativeID={optId(a.id)}
                    {...({ role: 'option', 'aria-selected': on } as object)}
                    onHoverIn={() => setActive(i)}
                    onPress={() => pick(a)}
                    style={{ minHeight: touch.min + 4, flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], backgroundColor: hot ? colors.accentSoft : 'transparent' }}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Txt variant="bodyStrong" numberOfLines={1}>
                        {a.name}
                      </Txt>
                      <Txt variant="small" tone="muted" numberOfLines={1}>
                        {sentence(a.category)}
                        {a.dayTrip ? ' · day trip' : ''}
                      </Txt>
                    </View>
                    {on && <Check size={18} color={colors.accent} aria-hidden />}
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>
      )}
    </View>
  );
}
