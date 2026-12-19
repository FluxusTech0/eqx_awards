// A ordem é a do processo: preparar, depois realizar o evento.
export const ADMIN_SECTIONS = [
  {
    path: '',
    label: 'Visão geral',
    group: '',
    help: 'Um resumo da edição ativa. O menu ao lado segue a ordem em que as coisas são feitas.',
  },
  {
    path: 'configuracoes',
    label: 'Configurações',
    group: 'Preparar',
    help: 'Comece aqui: dê nome ao prêmio, crie a edição e diga qual delas está ativa.',
  },
  {
    path: 'participantes',
    label: 'Participantes',
    group: 'Preparar',
    help: 'Cadastre a galera. Gere um código para quem vai votar e escolha um avatar: é o rosto que aparece na estatueta.',
  },
  {
    path: 'imagens',
    label: 'Imagens e músicas',
    group: 'Preparar',
    help: 'Envie aqui as fotos, prints, fundos e músicas. Depois eles aparecem para escolher nas outras telas.',
  },
  {
    path: 'frases',
    label: 'Biblioteca de frases',
    group: 'Preparar',
    help: 'Guarde as frases e os acontecimentos do ano. Na hora de indicar, é só escolher daqui.',
  },
  {
    path: 'categorias',
    label: 'Categorias',
    group: 'Preparar',
    help: 'Os prêmios da noite, como “Melhor frase”. A ordem definida aqui é a ordem da cerimônia.',
  },
  {
    path: 'indicados',
    label: 'Indicados',
    group: 'Preparar',
    help: 'Escolha a categoria e adicione quem concorre. “Indicar da biblioteca” já traz a foto e a frase.',
  },
  {
    path: 'votacao',
    label: 'Votação',
    group: 'No evento',
    help: 'Abra a votação quando tudo estiver pronto. Depois de aberta, categorias e indicados ficam travados.',
  },
  {
    path: 'cerimonia',
    label: 'Cerimônia',
    group: 'No evento',
    help: 'Abra a tela da cerimônia, compartilhe essa janela e comande a noite pelos botões dela.',
  },
  {
    path: 'hall-da-fama',
    label: 'Hall da Fama',
    group: 'No evento',
    help: 'Depois da cerimônia, arquive a edição para guardar os vencedores no histórico.',
  },
  {
    path: 'backup',
    label: 'Backup',
    group: 'Segurança',
    help: 'Baixe uma cópia de tudo. Faça antes de grandes mudanças e depois da cerimônia.',
  },
] as const;
