import type { Card, ColumnId, Member } from '../types';
import { COLUMNS } from '../types';
import { paths } from '../router';
import { usePageTitle } from '../usePageTitle';
import { ButtonLink, Link, Logo, Text } from '../ui';
import Column from '../components/Column';
import ThemePicker from '../components/ThemePicker';
import styles from './LandingPage.module.css';

// ---- Example board shown in the hero (illustrative: not real data) ----

const MEMBERS: Member[] = [
  { email: 'priya@example.com', displayName: 'Priya' },
  { email: 'marcus@example.com', displayName: 'Marcus' },
  { email: 'sam@example.com', displayName: 'Sam' },
];

/** ISO date n days from today, so the example never looks stale. */
function inDays(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function sample(id: string, title: string, column: ColumnId, priority: Card['priority'], due: number | null, assignee: string | null): Card {
  return { id, title, description: '', column, priority, dueDate: due === null ? '' : inDays(due), assignee, sortAt: id };
}

const EXAMPLE_CARDS: Card[] = [
  sample('1', 'Collect feedback from beta users', 'backlog', 'Low', null, null),
  sample('2', 'Plan Q1 roadmap', 'backlog', 'Medium', 21, 'sam@example.com'),
  sample('3', 'Design the onboarding flow', 'in-progress', 'High', 3, 'priya@example.com'),
  sample('4', 'Fix sign-in redirect bug', 'in-review', 'High', 1, 'marcus@example.com'),
  sample('5', 'Write release notes', 'in-review', 'Medium', 5, 'sam@example.com'),
  sample('6', 'Set up the staging environment', 'done', 'Medium', null, 'marcus@example.com'),
];

const findExampleMember = (email: string | null) => MEMBERS.find((m) => m.email === email) ?? null;
const noop = () => {};

// ---- Copy ----

const FEATURES = [
  { title: 'Boards for every project', text: 'Keep each project on its own board. Create, rename and delete boards whenever you need to.' },
  { title: 'A clear path to done', text: 'Every card moves through four stages: Backlog, In Progress, In Review and Done.' },
  { title: 'Cards with the details', text: 'Give a card a description, a High, Medium or Low priority, and optionally a due date and an assignee.' },
  { title: 'Live, shared updates', text: 'When a teammate adds, edits or moves a card, you see it right away. No refreshing.' },
  { title: 'Move cards your way', text: 'Drag and drop, or use the “Move to…” menu or the Status field. Fully usable from the keyboard.' },
  { title: 'Light and dark themes', text: 'Follow your system setting or pick a theme yourself. Colours are chosen for readable contrast.' },
];

const STEPS = [
  { title: 'Get added to the team', text: 'Flowboard is invite-only. A teammate adds your email from the Team menu.' },
  { title: 'Sign up or sign in', text: 'Create your account with that email, then sign in with a password or an emailed magic link.' },
  { title: 'Start a board', text: 'Create a board, add cards to Backlog, and move them across as the work progresses.' },
];

/** Public front page, shown at "/" to visitors who aren't signed in. */
export default function LandingPage() {
  usePageTitle('Flowboard – Team kanban boards');

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href={paths.boards()} className={styles.brand} aria-label="FlowBoard home">
          <Logo />
          <Text as="span">FlowBoard</Text>
        </Link>
        <nav className={styles.headerActions} aria-label="Account">
          <ThemePicker />
          <ButtonLink href={paths.signin()} variant="ghost">
            Sign in
          </ButtonLink>
          <ButtonLink href={paths.signup()} variant="primary">
            Sign up
          </ButtonLink>
        </nav>
      </header>

      <main>
        <section className={styles.hero} aria-labelledby="hero-title">
          <Text as="h1" id="hero-title" variant="display" className={styles.heroTitle}>
            Plan your team’s work on one shared board
          </Text>
          <Text variant="body" tone="muted" className={styles.lead}>
            Flowboard is a kanban board for small teams. Create boards, move cards from Backlog to Done, and see your teammates’
            changes as they happen.
          </Text>
          <div className={styles.cta}>
            <ButtonLink href={paths.signup()} variant="primary">
              Sign up
            </ButtonLink>
            <ButtonLink href={paths.signin()} variant="secondary">
              Sign in
            </ButtonLink>
          </div>
          <Text variant="caption" tone="muted">
            Flowboard is invite-only: ask a teammate to add your email, then sign up with it.
          </Text>

          <figure className={styles.preview}>
            {/* Decorative: the real Column and Card components with sample data, made inert so it can't be used. */}
            <div className={styles.previewBoard} aria-hidden="true" inert>
              {COLUMNS.map((col) => (
                <Column
                  key={col.id}
                  id={col.id}
                  label={col.label}
                  cards={EXAMPLE_CARDS.filter((c) => c.column === col.id)}
                  findMember={findExampleMember}
                  onDropCard={noop}
                  onOpenCard={noop}
                  onMoveCard={noop}
                  onAddCard={noop}
                />
              ))}
            </div>
            <figcaption className={styles.caption}>
              An example board with four columns: Backlog, In Progress, In Review and Done. Each card shows its priority, due date and
              assignee.
            </figcaption>
          </figure>
        </section>

        <section className={styles.section} aria-labelledby="features-title">
          <Text as="h2" id="features-title" variant="title">
            What’s in Flowboard
          </Text>
          <ul className={styles.features}>
            {FEATURES.map((f) => (
              <li key={f.title} className={styles.feature}>
                <Text as="h3" variant="heading">
                  {f.title}
                </Text>
                <Text variant="body-sm" tone="muted">
                  {f.text}
                </Text>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="steps-title">
          <Text as="h2" id="steps-title" variant="title">
            How it works
          </Text>
          <ol className={styles.steps}>
            {STEPS.map((s) => (
              <li key={s.title} className={styles.step}>
                <Text as="h3" variant="heading">
                  {s.title}
                </Text>
                <Text variant="body-sm" tone="muted">
                  {s.text}
                </Text>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.final} aria-labelledby="final-title">
          <Text as="h2" id="final-title" variant="title">
            Ready to get your team moving?
          </Text>
          <div className={styles.cta}>
            <ButtonLink href={paths.signup()} variant="primary">
              Sign up
            </ButtonLink>
            <ButtonLink href={paths.signin()} variant="secondary">
              Sign in
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <Text variant="caption" tone="muted">
          FlowBoard · A team kanban board
        </Text>
      </footer>
    </div>
  );
}
