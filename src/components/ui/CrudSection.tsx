import { confirmAction } from './confirmStore';
import { useState, type ReactNode } from 'react';
import { deleteRow, saveRow, useRefresh, type Row, type TableName } from '../../lib/crud';
import { errorMessage } from '../../lib/errors';
import { Button } from './Button';
import { EntityForm } from './EntityForm';
import { Message } from './feedback';
import type { Field, Values } from './fields';

type Item<T extends TableName> = Row<T> & { id: string };

interface Props<T extends TableName> {
  table: T;
  rows: Item<T>[];
  fields: Field[];
  /** Valores iniciais e fixos de um registro novo (ex.: a edição selecionada). */
  defaults?: Values;
  newLabel?: string;
  emptyText: string;
  describe: (row: Item<T>) => string;
  renderItem: (row: Item<T>) => ReactNode;
  prepare?: (values: Values) => Promise<Values>;
  /** Texto do pop-up de exclusão, quando apagar o registro leva outras coisas junto. */
  removeMessage?: (row: Item<T>) => string;
  /** Exclusão própria; sem ela, apaga só a linha. */
  onRemove?: (row: Item<T>) => Promise<void>;
}

interface ItemProps<T extends TableName> {
  row: Item<T>;
  onEdit: (row: Item<T>) => void;
  onRemove: (row: Item<T>) => void;
  children: ReactNode;
}

function ListItem<T extends TableName>({ row, onEdit, onRemove, children }: ItemProps<T>) {
  function handleEdit() {
    onEdit(row);
  }
  function handleRemove() {
    onRemove(row);
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-4">
      <div className="min-w-0 flex-1">{children}</div>
      <div className="flex gap-4 text-sm">
        <button type="button" className="underline" onClick={handleEdit}>
          Editar
        </button>
        <button type="button" className="text-red-300 underline" onClick={handleRemove}>
          Excluir
        </button>
      </div>
    </li>
  );
}

export function CrudSection<T extends TableName>(props: Props<T>) {
  const { table, rows, fields, defaults, emptyText, describe, renderItem, prepare } = props;
  const refresh = useRefresh();
  // null = formulário fechado; 'new' = novo registro
  const [editing, setEditing] = useState<Item<T> | 'new' | null>(null);
  const [error, setError] = useState('');

  function openNew() {
    setEditing('new');
  }
  function close() {
    setEditing(null);
  }

  async function submit(values: Values) {
    const isNew = editing === 'new';
    const payload = { ...(isNew ? defaults : {}), ...values };
    const ready = prepare ? await prepare(payload) : payload;
    await saveRow(table, ready as Partial<Row<T>>, isNew ? undefined : editing?.id);
    // prepare pode ter criado uma cópia pública de imagem: os seletores precisam vê-la.
    if (prepare) await refresh('media_assets');
    await refresh(table);
    close();
  }

  async function remove(row: Item<T>) {
    const accepted = await confirmAction({
      title: `Excluir "${describe(row)}"?`,
      message: props.removeMessage?.(row) ?? 'Essa ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!accepted) return;
    setError('');
    try {
      if (props.onRemove) await props.onRemove(row);
      else await deleteRow(table, row.id);
      await refresh(table);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  return (
    <div className="space-y-4">
      {editing === null ? (
        <Button type="button" onClick={openNew}>
          {props.newLabel ?? 'Adicionar'}
        </Button>
      ) : (
        <div className="space-y-4 rounded-xl border border-gold/40 bg-black/30 p-4">
          <h3 className="text-lg">
            {editing === 'new' ? (props.newLabel ?? 'Adicionar') : `Editando: ${describe(editing)}`}
          </h3>
          <EntityForm
            key={editing === 'new' ? 'new' : editing.id}
            fields={fields}
            initial={editing === 'new' ? defaults : (editing as Values)}
            onSubmit={submit}
            onCancel={close}
          />
        </div>
      )}
      {error && <Message tone="error">{error}</Message>}
      {rows.length === 0 ? (
        <p className="text-muted">{emptyText}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <ListItem key={row.id} row={row} onEdit={setEditing} onRemove={remove}>
              {renderItem(row)}
            </ListItem>
          ))}
        </ul>
      )}
    </div>
  );
}
