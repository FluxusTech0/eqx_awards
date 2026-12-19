import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Ballot } from '../src/features/voting/Ballot';
import { votingState } from '../src/features/voting/rules';

const castVote = vi.hoisted(() => vi.fn());
vi.mock('../src/features/voting/api', () => ({ castVote }));
afterEach(cleanup);

test('estado da votação conforme status e período', () => {
  const now = new Date('2026-12-20T12:00:00Z');
  const event = { status: 'voting_open' as const, voting_starts_at: null, voting_ends_at: null };
  expect(votingState(event, now)).toBe('open');
  expect(votingState({ ...event, status: 'draft' }, now)).toBe('not_open');
  expect(votingState({ ...event, voting_starts_at: '2026-12-21T00:00:00Z' }, now)).toBe('scheduled');
  expect(votingState({ ...event, voting_ends_at: '2026-12-19T00:00:00Z' }, now)).toBe('ended');
});

test('só envia depois da confirmação e informa a falha por categoria', async () => {
  castVote.mockResolvedValueOnce(undefined).mockRejectedValueOnce({ message: 'VOTING_CLOSED' });
  const category = (id: string) => ({
    id,
    name: `Categoria ${id}`,
    description: null,
    nominees: [{ id: `${id}-1`, name: `Indicado ${id}`, description: null }],
  });
  const onSaved = vi.fn().mockResolvedValue(undefined);
  render(<Ballot categories={[category('a'), category('b')]} saved={{}} allowChange onSaved={onSaved} />);

  fireEvent.click(screen.getByRole('radio', { name: /Indicado a/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
  fireEvent.click(screen.getByRole('radio', { name: /Indicado b/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Revisar e enviar (2)' }));
  expect(castVote).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Confirmar envio' }));
  expect(await screen.findByText('Categoria b: A votação não está aberta.')).toBeTruthy();
  expect(castVote.mock.calls).toEqual([['a', 'a-1'], ['b', 'b-1']]);
  expect(onSaved).toHaveBeenCalledOnce();
});

test('só passa para o próximo prêmio depois de escolher', () => {
  const category = (id: string) => ({
    id,
    name: `Categoria ${id}`,
    description: null,
    nominees: [{ id: `${id}-1`, name: `Indicado ${id}`, description: null }],
  });
  render(<Ballot categories={[category('a'), category('b')]} saved={{}} allowChange onSaved={vi.fn()} />);
  const next = screen.getByRole('button', { name: 'Próximo' }) as HTMLButtonElement;

  expect(next.disabled).toBe(true);
  expect(screen.queryByText('Categoria b')).toBeNull();
  fireEvent.click(screen.getByRole('radio'));
  fireEvent.click(next);
  expect(screen.getByText('Categoria b')).toBeTruthy();
});

test('voto já registrado fica travado quando não pode trocar', () => {
  const category = {
    id: 'a',
    name: 'A',
    description: null,
    nominees: [{ id: '1', name: 'Um', description: null }],
  };
  render(<Ballot categories={[category]} saved={{ a: '1' }} allowChange={false} onSaved={vi.fn()} />);
  expect((screen.getByRole('radio') as HTMLInputElement).disabled).toBe(true);
});
