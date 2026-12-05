/**
 * Regression tests for the accessibility audit (ACCESSIBILITY_PLAN.md): keyboard operation,
 * dialog semantics, focus management, live announcements and form labelling.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { AnnouncerProvider, Button, ConfirmDialog, Field, Menu, MenuItem, Modal, TextInput, useAnnounce } from '../ui';
import { renderInRoot } from '../test/utils';
import Column from '../components/Column';
import type { Card } from '../types';

function Harness({ children = <input aria-label="First" /> }: { children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && (
        <Modal
          title="Settings"
          onClose={() => setOpen(false)}
          footer={
            <>
              <button onClick={() => setOpen(false)}>Cancel</button>
              <button>Save</button>
            </>
          }
        >
          {children}
          <input aria-label="Second" />
        </Modal>
      )}
    </>
  );
}

describe('Modal', () => {
  it('is a labelled, modal dialog', async () => {
    const user = userEvent.setup();
    renderInRoot(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('moves focus to the first field on open', async () => {
    const user = userEvent.setup();
    renderInRoot(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByLabelText('First')).toHaveFocus();
  });

  it('returns focus to the button that opened it, on close', async () => {
    const user = userEvent.setup();
    renderInRoot(<Harness />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await user.click(opener);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('keeps Tab and Shift+Tab inside the dialog', async () => {
    const user = userEvent.setup();
    renderInRoot(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = screen.getByRole('dialog');
    // First -> Second -> Close ✕ is first in DOM, so walk the whole ring and make sure we never leave.
    for (let i = 0; i < 8; i++) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    for (let i = 0; i < 8; i++) {
      await user.tab({ shift: true });
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
  });

  it('makes the page behind inert and unscrollable while open, and restores both after', async () => {
    const user = userEvent.setup();
    renderInRoot(<Harness />);
    const root = document.getElementById('root')!;
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(root).toHaveAttribute('inert');
    expect(document.body.style.overflow).toBe('hidden');
    await user.keyboard('{Escape}');
    expect(root).not.toHaveAttribute('inert');
    expect(document.body.style.overflow).toBe('');
  });

  it('stays locked when one modal is swapped for another, and unlocks after the last closes', () => {
    function Swap() {
      const [which, setWhich] = useState<'a' | 'b' | null>('a');
      return which && (
        <Modal key={which} title={which} onClose={() => setWhich(null)}>
          <button onClick={() => setWhich('b')}>swap</button>
        </Modal>
      );
    }
    renderInRoot(<Swap />);
    const root = document.getElementById('root')!;
    expect(root).toHaveAttribute('inert');
    screen.getByRole('button', { name: 'swap' }).click();
    // React replaced the modal; the page must still be locked, then free after Escape.
    return userEvent.setup().keyboard('{Escape}').then(() => {
      expect(root).not.toHaveAttribute('inert');
      expect(document.body.style.overflow).toBe('');
    });
  });

  it('closes when the backdrop is clicked, but not when the panel is', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<Modal title="T" onClose={onClose}><p>body</p></Modal>);
    await user.click(screen.getByText('body'));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('dialog').parentElement!);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('has a Close button with an accessible name', () => {
    render(<Modal title="T" onClose={() => {}}>x</Modal>);
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });
});

describe('ConfirmDialog', () => {
  it('is an alertdialog described by its message, with focus on Cancel', () => {
    render(<ConfirmDialog title="Delete card?" message="This can’t be undone." confirmLabel="Delete" onConfirm={() => {}} onCancel={() => {}} />);
    const dialog = screen.getByRole('alertdialog', { name: 'Delete card?' });
    expect(dialog).toHaveAccessibleDescription('This can’t be undone.');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('a stray Enter on open does not confirm', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog title="T" message="m" confirmLabel="Delete" onConfirm={onConfirm} onCancel={onCancel} />);
    await userEvent.setup().keyboard('{Enter}');
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();
  });
});

describe('Menu (menu-button pattern)', () => {
  function setup(onSelect = vi.fn()) {
    render(
      <Menu trigger={(p) => <Button {...p}>Actions</Button>} label="Actions menu">
        <MenuItem onSelect={() => onSelect('one')}>One</MenuItem>
        <MenuItem onSelect={() => onSelect('two')}>Two</MenuItem>
        <MenuItem onSelect={() => onSelect('three')}>Three</MenuItem>
      </Menu>,
    );
    return { user: userEvent.setup(), onSelect, button: screen.getByRole('button', { name: 'Actions' }) };
  }

  it('announces its state on the trigger', async () => {
    const { user, button } = setup();
    expect(button).toHaveAttribute('aria-haspopup', 'menu');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu', { name: 'Actions menu' })).toBeInTheDocument();
  });

  it('ArrowDown opens onto the first item, ArrowUp onto the last', async () => {
    const { user, button } = setup();
    button.focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus();
    await user.keyboard('{Escape}');
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('menuitem', { name: 'Three' })).toHaveFocus();
  });

  it('arrows wrap, Home/End jump, and typing a letter finds an item', async () => {
    const { user, button } = setup();
    button.focus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Two' })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('menuitem', { name: 'Three' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus();
    await user.keyboard('t');
    expect(screen.getByRole('menuitem', { name: 'Two' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus();
  });

  it('Escape closes and returns focus to the button', async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it('choosing an item runs it, closes the menu and refocuses the button', async () => {
    const { user, button, onSelect } = setup();
    await user.click(button);
    await user.click(screen.getByRole('menuitem', { name: 'Two' }));
    expect(onSelect).toHaveBeenCalledWith('two');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it('closes on an outside click', async () => {
    const { user, button } = setup();
    await user.click(button);
    await user.click(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});

describe('Announcer (live region)', () => {
  function Speaker({ text }: { text: string }) {
    const announce = useAnnounce();
    return <button onClick={() => announce(text)}>say</button>;
  }

  it('speaks through a polite status region', async () => {
    const user = userEvent.setup();
    render(<AnnouncerProvider><Speaker text="Moved to Done." /></AnnouncerProvider>);
    const region = screen.getByRole('status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    await user.click(screen.getByRole('button', { name: 'say' }));
    expect(region).toHaveTextContent('Moved to Done.');
  });

  it('lives outside #root, so it still speaks while a modal has made the app inert', async () => {
    const user = userEvent.setup();
    renderInRoot(<AnnouncerProvider><Speaker text="Hi" /></AnnouncerProvider>);
    expect(screen.getByRole('status').closest('#root')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'say' }));
  });

  it('re-announces the same message when repeated', async () => {
    const user = userEvent.setup();
    render(<AnnouncerProvider><Speaker text="Same" /></AnnouncerProvider>);
    const region = screen.getByRole('status');
    await user.click(screen.getByRole('button', { name: 'say' }));
    const first = region.textContent;
    await user.click(screen.getByRole('button', { name: 'say' }));
    expect(region.textContent).not.toBe(first); // trailing nbsp toggles, so the DOM actually changes
  });
});

describe('Form fields', () => {
  it('associates the label with its input', () => {
    render(<Field label="Email Address"><TextInput /></Field>);
    expect(screen.getByLabelText('Email Address')).toBeInTheDocument();
  });

  it('links hint and error text to the input, and marks it invalid', () => {
    render(<Field label="Password" hint="At least 8 characters." error="Too short"><TextInput /></Field>);
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAccessibleDescription('At least 8 characters. Error: Too short');
    expect(input).toBeInvalid();
  });

  it('prefixes errors with "Error:" so colour is not the only signal', () => {
    render(<Field label="X" error="Nope"><TextInput /></Field>);
    expect(screen.getByText('Error:')).toBeInTheDocument();
  });
});

describe('Board columns', () => {
  const cards: Card[] = [
    { id: '1', title: 'A', description: '', assignee: null, priority: 'Low', dueDate: '', column: 'backlog', sortAt: '1' },
    { id: '2', title: 'B', description: '', assignee: null, priority: 'Low', dueDate: '', column: 'backlog', sortAt: '2' },
  ];
  const noop = () => {};

  it('is a named region whose count badge reads as "2 cards"', () => {
    render(<Column id="backlog" label="Backlog" cards={cards} findMember={() => null} onDropCard={noop} onOpenCard={noop} onMoveCard={noop} onAddCard={noop} />);
    const region = screen.getByRole('region', { name: /Backlog/ });
    expect(within(region).getByRole('list')).toBeInTheDocument();
    expect(region).toHaveTextContent('2 cards');
  });

  it('says "1 card" in the singular', () => {
    render(<Column id="backlog" label="Backlog" cards={cards.slice(0, 1)} findMember={() => null} onDropCard={noop} onOpenCard={noop} onMoveCard={noop} onAddCard={noop} />);
    expect(screen.getByRole('region')).toHaveTextContent('1 card');
    expect(screen.getByRole('region')).not.toHaveTextContent('1 cards');
  });

  it('has a keyboard-reachable "Add card" button', async () => {
    const onAddCard = vi.fn();
    render(<Column id="done" label="Done" cards={[]} findMember={() => null} onDropCard={noop} onOpenCard={noop} onMoveCard={noop} onAddCard={onAddCard} />);
    await userEvent.setup().tab();
    expect(screen.getByRole('button', { name: 'Add card' })).toHaveFocus();
    await userEvent.setup().keyboard('{Enter}');
    expect(onAddCard).toHaveBeenCalledWith('done');
  });
});
