import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { RequireAdmin } from '../src/app/RequireAdmin';
import { parseBranding } from '../src/features/settings/validate';

const auth = vi.hoisted(() => ({ value: {} }));
vi.mock('../src/features/auth/useAuth', () => ({ useAuth: () => auth.value }));

afterEach(cleanup);

test.each([
  [{ isSignedIn: false }, 'login'],
  [{ isSignedIn: true, isAdmin: false }, 'Área restrita a administradores.'],
  [{ isSignedIn: true, isAdmin: true }, 'painel'],
])('guarda do admin: %o', (value, expected) => {
  auth.value = value;
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <Routes>
        <Route element={<RequireAdmin />}>
          <Route path="/admin" element={<p>painel</p>} />
        </Route>
        <Route path="/entrar" element={<p>login</p>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText(expected)).toBeTruthy();
});

test('valida nome e cor da premiação', () => {
  const form = new FormData();
  form.set('site_name', '   ');
  form.set('primary_color', '#d4af37');
  expect(parseBranding(form)).toContain('nome');

  form.set('site_name', ' EQX Awards ');
  expect(parseBranding(form)).toEqual({ site_name: 'EQX Awards', tagline: '', primary_color: '#d4af37' });

  form.set('primary_color', 'red');
  expect(parseBranding(form)).toBe('Cor inválida.');
});
