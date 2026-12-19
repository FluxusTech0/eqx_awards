// Dados de exemplo do modo demonstração. Imagens e sons são gerados aqui (sem direitos de terceiros).
import { createHash, randomUUID } from 'node:crypto';

const PEOPLE = ['Ana', 'Bruno', 'Carla', 'Diego', 'Rafa', 'Bia'];
const COLORS = ['#b4533c', '#2f7d6d', '#5b4b9a', '#9a6b1f', '#2d6a9f', '#8c3f6e'];

/** Um avatar simples com a inicial, em SVG. */
const avatar = (name, color) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <rect width="400" height="400" fill="${color}"/>
  <circle cx="200" cy="160" r="80" fill="#fff" opacity=".9"/>
  <path d="M60 400c0-90 62-140 140-140s140 50 140 140z" fill="#fff" opacity=".9"/>
  <text x="200" y="195" font-family="Arial" font-size="100" font-weight="700" text-anchor="middle" fill="${color}">${name[0]}</text>
</svg>`;

/** WAV mono de 16 bits; `sample(t)` devolve um valor entre -1 e 1. */
function wav(seconds, sample) {
  const rate = 16000;
  const samples = Math.floor(seconds * rate);
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write('RIFF');
  buffer.writeUInt32LE(36 + samples * 2, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i += 1) {
    buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample(i / rate))) * 30000), 44 + i * 2);
  }
  return buffer;
}

const tone = (frequency, t) => Math.sin(2 * Math.PI * frequency * t);
const SOUNDS = {
  abertura: wav(4, (t) => 0.3 * tone([262, 330, 392, 523][Math.min(3, Math.floor(t * 2))], t) * Math.min(1, (4 - t) * 2)),
  suspense: wav(6, (t) => (0.15 + t / 20) * tone(90, t) * (t * (3 + t) % 1 < 0.5 ? 1 : 0.2)),
  vencedor: wav(3, (t) => 0.2 * (tone(523, t) + tone(659, t) + tone(784, t)) * Math.max(0, 1 - t / 3)),
  aplausos: wav(4, (t) => (Math.random() * 2 - 1) * 0.25 * Math.min(1, t * 3, (4 - t) / 2)),
};

export async function seed(db, files, { adminId, adminEmail, voterCode }) {
  const insert = async (table, row) => {
    const keys = Object.keys(row);
    await db.query(
      `insert into public.${table} (${keys.join(', ')}) values (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
      Object.values(row),
    );
    return row.id;
  };

  const addFile = async (fileName, type, data, purpose) => {
    const path = `demo/${fileName}`;
    files.set(`publico/${path}`, { type, data });
    return insert('media_assets', {
      id: randomUUID(), bucket: 'publico', storage_path: path, file_name: fileName,
      mime_type: type, size_bytes: data.length, purpose,
    });
  };

  await db.query('insert into auth.users values ($1, $2, now())', [adminId, adminEmail]);
  await insert('admins', { user_id: adminId, email: adminEmail });

  const hash = createHash('sha256').update(voterCode.replace(/[^A-Z0-9]/g, '')).digest('hex');
  const people = [];
  for (const [index, name] of PEOPLE.entries()) {
    const image = await addFile(`${name.toLowerCase()}.svg`, 'image/svg+xml', Buffer.from(avatar(name, COLORS[index])), 'indicados');
    const id = await insert('participants', { id: randomUUID(), display_name: name, avatar_media_id: image, has_code: true });
    await insert('participant_codes', { participant_id: id, code_hash: hash });
    people.push({ id, name, image });
  }

  const sounds = {};
  for (const [name, data] of Object.entries(SOUNDS)) sounds[name] = await addFile(`${name}.wav`, 'audio/wav', data, 'geral');

  /** Cria a edição em rascunho (só assim o banco deixa cadastrar indicados) e devolve os votos. */
  async function edition(event, categories) {
    const eventId = await insert('events', { id: randomUUID(), ...event });
    for (const [order, category] of categories.entries()) {
      const categoryId = await insert('categories', {
        id: randomUUID(), event_id: eventId, name: category.name, description: category.about, display_order: order + 1,
      });
      const nominees = [];
      for (const [position, [who, quote]] of category.nominees.entries()) {
        const person = people[who];
        const phraseId = quote
          ? await insert('phrases', {
              id: randomUUID(), text: quote, author_participant_id: person.id, author_name: person.name,
              year: event.year, related_category: category.name,
            })
          : null;
        nominees.push(
          await insert('nominees', {
            id: randomUUID(), category_id: categoryId, participant_id: person.id, phrase_id: phraseId,
            name: person.name, description: quote ?? null, image_media_id: person.image, display_order: position + 1,
          }),
        );
      }
      // cinco pessoas votam (a Ana fica de fora, para você votar): 4 no primeiro, 1 no segundo
      for (const [index, voter] of people.slice(1).entries()) {
        const nominee = nominees[index < 4 ? category.winner : (category.winner + 1) % nominees.length];
        await insert('votes', { id: randomUUID(), voter_id: voter.id, category_id: categoryId, nominee_id: nominee });
      }
    }
    return eventId;
  }

  const past = await edition({ name: 'Premiação Demonstração', year: 2025 }, [
    { name: 'Frase do ano', winner: 0, nominees: [[1, 'Era só mais uma partida.'], [2, 'Eu nunca disse isso.'], [3, 'Amanhã eu acordo cedo.']] },
    { name: 'Rei do atraso', winner: 1, nominees: [[4], [5], [1]] },
  ]);
  await db.query(
    `insert into public.category_results (category_id, nominee_id, votes_count, revealed_at)
     select v.category_id, v.nominee_id, count(*), now() from public.votes v
     join public.categories c on c.id = v.category_id where c.event_id = $1
     group by v.category_id, v.nominee_id having count(*) = 4`,
    [past],
  );
  await db.query(`update public.events set status = 'archived' where id = $1`, [past]);

  const current = await edition(
    {
      name: 'Premiação Demonstração 2026', year: 2026,
      ceremony_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      opening_text: 'Sejam bem-vindos à noite mais aguardada do servidor!',
      closing_text: 'Obrigado a todos. Até o ano que vem!',
      suspense_seconds: 4, countdown_seconds: 3,
      opening_audio_media_id: sounds.abertura, suspense_audio_media_id: sounds.suspense,
      winner_audio_media_id: sounds.vencedor, applause_audio_media_id: sounds.aplausos,
    },
    [
      { name: 'Melhor frase', about: 'A pérola que ninguém esquece.', winner: 0, nominees: [[1, 'Confia, eu já fiz isso antes.'], [2, 'O plano era ótimo na minha cabeça.'], [3, 'Só mais cinco minutos.']] },
      { name: 'Maior pateta', about: 'Quem mais se superou este ano.', winner: 1, nominees: [[4], [3], [5]] },
      { name: 'MVP do servidor', about: 'Carregou todo mundo.', winner: 2, nominees: [[0], [5], [2], [1]] },
      { name: 'Melhor momento', about: 'Aquela cena histórica.', winner: 0, nominees: [[5, 'Caiu a internet bem na final.'], [4, 'Mandou o áudio no grupo errado.']] },
    ],
  );
  await db.query(`update public.events set status = 'voting_open' where id = $1`, [current]);
  await db.query(
    `update public.app_settings set active_event_id = $1, site_name = 'Premiação Demonstração',
     intro_text = 'Modo demonstração: dados de exemplo, nada é salvo.'`,
    [current],
  );
}
