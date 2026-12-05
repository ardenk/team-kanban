import { useTheme, type ThemeChoice } from '../theme';
import { SegmentedControl, type SegmentOption } from '../ui';

const OPTIONS: SegmentOption<ThemeChoice>[] = [
  { value: 'light', label: 'Light', title: 'Light mode' },
  { value: 'system', label: 'System', title: 'Match browser setting' },
  { value: 'dark', label: 'Dark', title: 'Dark mode' },
];

export default function ThemePicker({ fullWidth, inMenu }: { fullWidth?: boolean; inMenu?: boolean }) {
  const [choice, setChoice] = useTheme();
  return (
    <SegmentedControl
      aria-label="Color theme"
      options={OPTIONS}
      value={choice}
      onChange={setChoice}
      fullWidth={fullWidth}
      size="sm"
      inMenu={inMenu}
    />
  );
}
