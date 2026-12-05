import { memberLabel, type Member } from '../types';
import { Avatar, Menu, MenuDivider, MenuItem, MenuSection, Text } from '../ui';
import ThemePicker from './ThemePicker';
import styles from './UserMenu.module.css';

interface Props {
  me: Member;
  onEditProfile: () => void;
  onOpenTeam: () => void;
  onSignOut: () => void;
}

export default function UserMenu({ me, onEditProfile, onOpenTeam, onSignOut }: Props) {
  const label = memberLabel(me);

  return (
    <Menu
      trigger={(props) => (
        <button {...props} className={styles.trigger} aria-label={`Account menu for ${label}`}>
          <Avatar name={label} />
          <span className={styles.chevron} aria-hidden="true">
            ▾
          </span>
        </button>
      )}
    >
      <MenuItem onSelect={onEditProfile} className={styles.profile} title="Edit your name">
        <Avatar name={label} size="lg" />
        <span className={styles.profileText}>
          <Text as="span" variant="body-sm" weight="medium">
            {label}
          </Text>
          {me.displayName && (
            <Text as="span" variant="caption" tone="muted" className={styles.email}>
              {me.email}
            </Text>
          )}
          <span className={styles.hint}>Edit profile</span>
        </span>
      </MenuItem>
      <MenuDivider />
      <MenuItem onSelect={onOpenTeam}>Team</MenuItem>
      <MenuSection label="Theme">
        <ThemePicker fullWidth inMenu />
      </MenuSection>
      <MenuDivider />
      <MenuItem onSelect={onSignOut}>Sign out</MenuItem>
    </Menu>
  );
}
