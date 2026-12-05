import type { Member } from '../types';
import { paths } from '../router';
import { Link, Logo, Text } from '../ui';
import UserMenu from './UserMenu';
import styles from './AppHeader.module.css';

interface Props {
  me: Member;
  onEditProfile: () => void;
  onOpenTeam: () => void;
  onSignOut: () => void;
}

/** Figma "Navbar" (Primary): brand + Boards link, account menu on the right. */
export default function AppHeader({ me, onEditProfile, onOpenTeam, onSignOut }: Props) {
  return (
    <header className={styles.primary}>
      <nav className={styles.left} aria-label="Main">
        <Link href={paths.boards()} className={styles.brand} aria-label="FlowBoard home">
          <Logo />
          <Text as="span">FlowBoard</Text>
        </Link>
        <Link href={paths.boards()} tone="nav">
          Boards
        </Link>
      </nav>
      <UserMenu me={me} onEditProfile={onEditProfile} onOpenTeam={onOpenTeam} onSignOut={onSignOut} />
    </header>
  );
}
