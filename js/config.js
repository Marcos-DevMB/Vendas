/* Configuração padrão do site. Preencha UMA vez (e envie ao GitHub): ninguém precisa digitar nada no app.
   Passo a passo: nuvem/LEIA-ME-NUVEM.md */
window.CONFIG = {
  // --- Base online (Supabase). Com isto preenchido, o app pede login e lê os dados da nuvem. ---
  supabaseUrl: 'https://ptelpfzdajjodzmdxyju.supabase.co',   // exemplo: 'https://abcdxyz.supabase.co'
  supabaseKey: 'sb_publishable_gk-aoODHIjGrkEaO5OW4jA_YbWTL4yC',   // chave PÚBLICA (sb_publishable_... ou "anon"). Pode ficar no GitHub; NUNCA coloque a chave secreta aqui.

  // --- Só se NÃO usar a base online: conector que roda no seu computador ---
  conectorLocal: 'http://localhost:8787',

  // Intervalo da atualização automática enquanto o app está aberto (minutos)
  atualizarMin: 30,
};
