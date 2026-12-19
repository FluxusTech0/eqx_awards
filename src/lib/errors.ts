const IN_USE = 'Este item está em uso em outro cadastro e não pode ser excluído.';

const BY_CODE: Record<string, string> = {
  '23001': IN_USE, // Postgres 18 usa este código para ON DELETE RESTRICT
  '23503': IN_USE,
  '23505': 'Já existe um registro com esses dados.',
  '23514': 'Algum campo está fora do formato permitido.',
  '42501': 'Você não tem permissão para esta ação.',
};

const BY_MESSAGE: Record<string, string> = {
  INVALID_CODE: 'Nome ou código não conferem.',
  'Anonymous sign-ins are disabled':
    'A entrada por código está desligada no Supabase. Avise quem administra a premiação.',
  USER_NOT_FOUND: 'Não há conta confirmada com este e-mail. Crie-a no painel do Supabase.',
  'Invalid login credentials': 'E-mail ou senha incorretos.',
  NOT_ALLOWED: 'Sua conta não está liberada para esta ação.',
  CATEGORY_UNAVAILABLE: 'Esta categoria não está mais disponível.',
  VOTING_CLOSED: 'A votação não está aberta.',
  INVALID_NOMINEE: 'Este indicado não pertence à categoria.',
  ALREADY_VOTED: 'Você já votou nesta categoria e a troca não é permitida.',
  NOT_TOP_VOTED: 'Só é possível escolher entre os mais votados.',
  ALREADY_REVEALED: 'O resultado já foi revelado.',
  NO_WINNER: 'Esta categoria ainda não tem vencedor. Defina um na tela Votação.',
  VOTING_NOT_CLOSED: 'A apuração só é liberada depois de encerrar a votação.',
  INVALID_STATUS: 'A edição não está em um estado que permita essa ação.',
  EVENT_LOCKED: 'A votação desta edição já abriu: este conteúdo está travado.',
  EVENT_HAS_VOTES: 'Esta edição já tem votos.',
  FORBIDDEN: 'Só um administrador pode fazer isso.',
  NOT_TEST_EVENT: 'Só edições marcadas como teste podem ser excluídas com tudo.',
  CANNOT_REOPEN_VOTING: 'A votação encerrada não pode ser reaberta.',
};

export function errorMessage(cause: unknown): string {
  const { code, message } = (cause ?? {}) as { code?: string; message?: string };
  return (
    (message && BY_MESSAGE[message]) ||
    (code && BY_CODE[code]) ||
    message ||
    'Não foi possível concluir a operação.'
  );
}
