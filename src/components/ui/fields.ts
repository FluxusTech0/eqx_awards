export type FieldType =
  | 'text'
  | 'textarea'
  | 'url'
  | 'number'
  | 'date'
  | 'datetime'
  | 'color'
  | 'checkbox'
  | 'select'
  /** escolhe da biblioteca ou envia um arquivo novo (o valor vira um File) */
  | 'image'
  | 'audio'
  | 'tags';

export interface Option {
  value: string;
  label: string;
  /** Miniatura mostrada quando a opção está selecionada. */
  preview?: string;
}

export interface Field {
  name: string;
  label: string;
  type?: FieldType;
  required?: boolean;
  maxLength?: number;
  options?: Option[];
  /** Campos com o mesmo grupo (seguidos) ficam num bloco com esse título. */
  group?: string;
  /** Explicação curta abaixo do campo. */
  hint?: string;
  /** imagem ou áudio em card próprio, explicando quando é usado */
  when?: string;
  /** onde guardar o arquivo enviado por um campo de imagem ou áudio (padrão: público) */
  bucket?: 'publico' | 'biblioteca';
}

export type Values = Record<string, unknown>;

const pad = (n: number) => String(n).padStart(2, '0');

/** ISO do banco -> valor de <input type="datetime-local"> no fuso do navegador. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function parseForm(fields: Field[], formData: FormData): Values {
  return Object.fromEntries(
    fields.map(({ name, type }) => {
      const raw = String(formData.get(name) ?? '').trim();
      if (type === 'checkbox') return [name, formData.has(name)];
      const file = formData.get(`${name}__file`);
      if ((type === 'image' || type === 'audio') && file instanceof File && file.size > 0) return [name, file];
      if (type === 'tags') return [name, raw.split(',').map((t) => t.trim()).filter(Boolean)];
      if (!raw) return [name, null];
      if (type === 'number') return [name, Number(raw)];
      if (type === 'datetime') return [name, new Date(raw).toISOString()];
      return [name, raw];
    }),
  );
}
