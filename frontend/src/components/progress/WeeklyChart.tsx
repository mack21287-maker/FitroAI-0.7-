import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, type, fonts } from '@/src/theme';

/** Format a duration expressed in hours to "Xm" (under 60 min) or
 *  "Xh" / "Xh Ym" (at or above 60 min). Single source of truth for the
 *  Progress screen so the Study Hours card, the weekly-total label, and the
 *  chart axis all read the same. */
export function formatDuration(h: number): string {
  const totalMinutes = Math.max(0, Math.round(h * 60));
  if (totalMinutes === 0) return '0m';
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return mm === 0 ? `${hh}h` : `${hh}h ${mm}m`;
}

/** Snap the chart's y-axis max to a friendly round number so tiny data
 *  doesn't blow up to full-height bars and the scale label reads cleanly. */
export function niceMax(dataMax: number): number {
  if (dataMax <= 0) return 1;         // empty-week default scale is 1h
  if (dataMax <= 0.25) return 0.25;   // 15m
  if (dataMax <= 0.5) return 0.5;     // 30m
  if (dataMax <= 1) return 1;         // 1h
  if (dataMax <= 2) return 2;
  if (dataMax <= 3) return 3;
  if (dataMax <= 5) return 5;
  return Math.ceil(dataMax);
}

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Minimum bar height (as % of plot area) for any day with positive activity.
 *  Ensures a couple minutes never look identical to a true-zero day. */
const MIN_BAR_PCT = 14;

export function WeeklyChart({
  hours,
  todayIndex,
}: {
  hours: number[];
  todayIndex: number;
}) {
  const dataMax = Math.max(0, ...hours);
  const scaleMax = niceMax(dataMax);

  return (
    <View style={styles.wrap} testID="weekly-chart">
      <View style={styles.plot}>
        {/* Scale reference — gridline at 100% of scaleMax with a label so
            the user can tell what a full bar represents. */}
        <View style={styles.gridTopRow} pointerEvents="none">
          <View style={styles.gridLine} />
          <Text style={styles.gridLabel} testID="weekly-scale-max">
            {formatDuration(scaleMax)}
          </Text>
        </View>

        <View style={styles.bars}>
          {DAY_LABELS.map((_, i) => {
            const value = hours[i] ?? 0;
            const isToday = i === todayIndex;
            const isZero = value <= 0;

            if (isZero) {
              return (
                <View
                  key={i}
                  style={styles.col}
                  testID={`weekly-day-${i}${isToday ? '-today' : ''}-zero`}
                >
                  {/* Deliberate empty-state marker: a small muted dash sitting
                      exactly on the baseline. Never rises off the axis so it
                      cannot be mistaken for a bar of activity. */}
                  <View
                    style={[styles.zeroMarker, isToday && styles.zeroMarkerToday]}
                  />
                </View>
              );
            }

            const rawPct = (value / scaleMax) * 100;
            const pct = Math.min(100, Math.max(MIN_BAR_PCT, rawPct));
            return (
              <View
                key={i}
                style={styles.col}
                testID={`weekly-day-${i}${isToday ? '-today' : ''}`}
              >
                <View
                  style={[
                    styles.bar,
                    {
                      height: `${pct}%`,
                      backgroundColor: isToday ? colors.accentDeep : colors.accent,
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.labels}>
        {DAY_LABELS.map((d, i) => (
          <Text
            key={i}
            style={[
              styles.label,
              i === todayIndex && { color: colors.accent, fontFamily: fonts.sansSemi },
            ]}
          >
            {d}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 170 },
  plot: { flex: 1, position: 'relative', paddingTop: 16 },
  gridTopRow: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  gridLine: { flex: 1, height: 1, backgroundColor: colors.border },
  gridLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 10,
    color: colors.textTertiary,
    letterSpacing: 0.4,
    minWidth: 32,
    textAlign: 'right',
  },
  bars: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 4,
  },
  col: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  bar: { width: 14, borderRadius: 4, position: 'absolute', bottom: 0 },
  zeroMarker: {
    width: 14,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.bgTertiary,
  },
  zeroMarkerToday: { backgroundColor: colors.borderStrong },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
  },
  label: {
    fontFamily: fonts.sansMedium,
    fontSize: type.caption,
    color: colors.textTertiary,
    flex: 1,
    textAlign: 'center',
  },
});
