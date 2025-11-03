const qrcode = require("qrcode-terminal");
const { Client } = require("whatsapp-web.js");
const client = new Client();

//Inicio
client.on("qr", (qr) => {
  qrcode.generate(qr, { small: true });
});

client.on("ready", async () => {
  console.log("✅ Bot conectado com sucesso!");

  const chats = await client.getChats();
  const grupos = chats.filter((chat) => chat.isGroup);

  console.log("\n📋 GRUPOS DISPONÍVEIS:\n");
  grupos.forEach((g) => {
    console.log(`${g.name} — ID: ${g.id._serialized}`);
  });

  console.log(
    '\nCopie o ID do grupo "Curitiba TI" e substitua no código se necessário.\n'
  );
});

client.initialize();

//Funil
const delay = (ms) => new Promise((res) => setTimeout(res, ms));
const userState = {};

//Fluxo
client.on("message", async (msg) => {
  const from = msg.from;
  const text = msg.body.trim().toLowerCase();

  //Mensagem inicial
  if (
    msg.body.match(/(menu|Menu|dia|tarde|noite|oi|Oi|Olá|olá|ola|Ola)/i) &&
    from.endsWith("@c.us")
  ) {
    const chat = await msg.getChat();
    userState[from] = {}; // reseta estado

    await delay(1000);
    await chat.sendStateTyping();
    await delay(1000);

    await client.sendMessage(
      from,
      `👋 Olá!\n\n` +
        `Você entrou em contato com a *Seção de Tecnologia da Informação do IFPR - Campus Curitiba*.\n\n` +
        `🕗 *Horário de atendimento:* segunda a sexta, das *8h às 20h*.\n\n` +
        `Este canal é destinado a situações de suporte técnico que demandam atenção imediata.\n\n` +
        `Para solicitações gerais, orientamos que seja aberto um chamado no SUAP:\n` +
        `👉 *Central de Serviços > Abrir Chamado > Tecnologia da Informação.*\n\n` +
        `Por favor, selecione uma das opções abaixo:\n\n` +
        `1️⃣ Problemas de rede (Wi-Fi, internet, acesso a sistemas)\n` +
        `2️⃣ Equipamentos com defeito (computadores, projetores, impressoras)\n` +
        `3️⃣ Problemas de login ou conta (SUAP, e-mail, Teams, etc.)\n` +
        `4️⃣ Outro tipo de problema`
    );

    userState[from].etapa = "tipoProblema";
    return;
  }

  //Tipo de problema
  if (userState[from]?.etapa === "tipoProblema" && /^[1-4]$/.test(text)) {
    const tipos = {
      1: "Problema de rede",
      2: "Equipamento com defeito",
      3: "Problema de login ou conta",
      4: "Outro tipo de problema",
    };
    userState[from].tipo = tipos[text];
    userState[from].etapa = "emergencia";

    const chat = await msg.getChat();
    await delay(1000);
    await chat.sendStateTyping();
    await delay(1000);

    await client.sendMessage(
      from,
      `Entendido 👍\nVocê informou: *${tipos[text]}*.\n\n` +
        `➡️ O problema relatado *está impedindo completamente o uso do local ou das atividades?*\n\n` +
        `Responda *SIM* se o problema impacta de forma imediata,\n` +
        `ou *NÃO* se é algo pontual que pode aguardar.`
    );
    return;
  }

  //Não urgente
  if (userState[from]?.etapa === "emergencia" && /^(nao|não)$/i.test(text)) {
    const chat = await msg.getChat();
    await delay(1000);
    await chat.sendStateTyping();
    await delay(1000);

    await client.sendMessage(
      from,
      `📋 Agradecemos pelas informações!\n\n` +
        `Como a Seção de TI é um setor de *alta demanda*, recomendamos que seu pedido seja registrado no SUAP:\n\n` +
        `👉 *https://suap.ifpr.edu.br*\n` +
        `🧭 Caminho: *Central de Serviços > Abrir Chamado > Tecnologia da Informação.*\n\n` +
        `💡 Dica: quanto mais detalhes você incluir, mais rápido poderemos ajudar.\n\n` +
        `Caso precise de suporte imediato em outro momento, este canal estará sempre à disposição.`
    );

    delete userState[from];
    return;
  }

  //Urgente
  if (userState[from]?.etapa === "emergencia" && /^sim$/i.test(text)) {
    userState[from].etapa = "esperandoNome";
    const chat = await msg.getChat();

    await delay(1000);
    await chat.sendStateTyping();
    await delay(1000);

    await client.sendMessage(
      from,
      `✅ Entendido!\n\n` +
        `Por favor, digite seu *nome completo* para que possamos registrar.`
    );
    return;
  }

  //Nome
  if (userState[from]?.etapa === "esperandoNome") {
    userState[from].nome = msg.body.trim();
    userState[from].etapa = "esperandoLocalExato";

    const chat = await msg.getChat();
    await delay(1000);
    await chat.sendStateTyping();
    await delay(1000);

    await client.sendMessage(
      from,
      `Perfeito, ${userState[from].nome.split(" ")[0]}! 👌\n\n` +
        `Agora, digite *o local exato* onde o problema está ocorrendo.\n` +
        `Exemplo: Laboratório 203, Bloco B, Sala 12 etc.`
    );
    return;
  }

  //Local Exato
  if (userState[from]?.etapa === "esperandoLocalExato") {
    userState[from].localExato = msg.body.trim();
    userState[from].etapa = "esperandoResumo"; // 🆕 nova etapa

    const chat = await msg.getChat();
    await delay(1000);
    await chat.sendStateTyping();
    await delay(1000);

    // 🆕 Solicita breve resumo
    await client.sendMessage(
      from,
      `Ótimo! 📍\nAgora envie um *breve resumo (em poucas palavras)* sobre o problema.\n` +
        `Exemplo: "Computador não liga", "Wi-Fi caiu", "Projetor sem imagem"...`
    );
    return;
  }

  // 🆕 Etapa: Resumo do problema
  if (userState[from]?.etapa === "esperandoResumo") {
    userState[from].resumoProblema = msg.body.trim();
    userState[from].etapa = "confirmarEnvio";

    const resumo =
      `🆘 *Resumo do atendimento:*\n\n` +
      `👤 Nome: ${userState[from].nome}\n` +
      `💻 Tipo de problema: ${userState[from].tipo}\n` +
      `📌 Local exato: ${userState[from].localExato}\n` +
      `📝 Resumo: ${userState[from].resumoProblema}\n\n` +
      `Deseja confirmar o envio dessas informações para a equipe da *Curitiba TI*?\n` +
      `Responda *SIM* para confirmar ou *NÃO* para reiniciar.`;

    const chat = await msg.getChat();
    await delay(1000);
    await chat.sendStateTyping();
    await delay(1000);

    await client.sendMessage(from, resumo);
    return;
  }

  //Confirmar Mensagem
  if (userState[from]?.etapa === "confirmarEnvio" && /^sim$/i.test(text)) {
    await delay(1000);
    await client.sendMessage(
      from,
      `✅ Suas informações foram enviadas com sucesso à equipe da *Curitiba TI*!`
    );

    const resumo =
      `🚨 *Nova emergência de TI reportada:*\n\n` +
      `👤 *Nome:* ${userState[from].nome}\n` +
      `💻 *Tipo de problema:* ${userState[from].tipo}\n` +
      `📌 *Local exato:* ${userState[from].localExato}\n` +
      `📝 *Resumo:* ${userState[from].resumoProblema}\n\n` +
      `Mensagem automática do assistente de suporte.`;

    try {
      await client.sendMessage("554191559111-1415389976@g.us", resumo);
      console.log("📨 Mensagem enviada com sucesso ao grupo TI!");
    } catch (err) {
      console.error("❌ Erro ao enviar mensagem para o grupo:", err);
    }

    delete userState[from];
    return;
  }

  //Não confirmação
  if (
    userState[from]?.etapa === "confirmarEnvio" &&
    /^(nao|não)$/i.test(text)
  ) {
    await client.sendMessage(
      from,
      `Tudo bem! 😊\nVamos recomeçar o atendimento.\nEnvie *menu* para iniciar novamente.`
    );
    delete userState[from];
    return;
  }
});
