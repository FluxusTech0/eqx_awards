import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { ConfirmDialog } from '../src/components/ui/ConfirmDialog';
import { confirmAction } from '../src/components/ui/confirmStore';

afterEach(cleanup);

test.each([
  ['Excluir', true],
  ['Cancelar', false],
])('o botão %s do pop-up responde %s', async (label, expected) => {
  render(<ConfirmDialog />);
  let answer!: Promise<boolean>;
  act(() => {
    answer = confirmAction({ title: 'Excluir "X"?', message: 'Sem volta.', confirmLabel: 'Excluir', danger: true });
  });
  // jsdom não abre o <dialog> de verdade, por isso "hidden"
  fireEvent.click(screen.getByRole('button', { name: label, hidden: true }));
  expect(await answer).toBe(expected);
  expect(screen.queryByText('Sem volta.')).toBeNull();
});
