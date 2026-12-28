/* Tabuleiro, cartas e eventos */
export const GROUPS = {
  marrom:{house:50}, lima:{house:50}, "azul-claro":{house:50}, rosa:{house:100}, turquesa:{house:100}, laranja:{house:100},
  vermelho:{house:150}, roxo:{house:150}, amarelo:{house:150}, verde:{house:200}, grafite:{house:200}, "azul-escuro":{house:200}
};
export const COLORS = {marrom:"#96603a",lima:"#a6d52a",turquesa:"#12a594",roxo:"#8a45d6",grafite:"#4b5563","azul-claro":"#62c8ea",rosa:"#ee5fa0",laranja:"#ff8c2e",vermelho:"#e5392f",amarelo:"#ffcb1f",verde:"#22a35a","azul-escuro":"#2b55c4"};
export const LIGHT = new Set(["lima","azul-claro","amarelo","laranja","rosa"]);
// Tabuleiro de 56 casas: 13 por lado, mais os cantos. s = nome curto; stadium = estádio de futebol.
export const BOARD = [
  {type:"start", name:"Partida"},
  {type:"prop", name:"Ver-o-Peso (Belém)", s:"Ver-o-Peso", price:60, group:"marrom"},
  {type:"chest", name:"Cofre Comunitário"},
  {type:"prop", name:"Pelourinho (Salvador)", s:"Pelourinho", price:60, group:"marrom"},
  {type:"tax", name:"Leão do Imposto de Renda", s:"Leão do IR", amount:200},
  {type:"prop", name:"Gruta Azul (Bonito)", s:"Bonito", price:80, group:"lima"},
  {type:"prop", name:"Pantanal", price:80, group:"lima"},
  {type:"rail", name:"Aeroporto de Congonhas", s:"Congonhas", price:200},
  {type:"prop", name:"Chapada dos Veadeiros", price:100, group:"lima"},
  {type:"chance", name:"Sorte ou Revés"},
  {type:"prop", name:"Boa Viagem (Recife)", s:"Boa Viagem", price:100, group:"azul-claro"},
  {type:"prop", name:"Lençóis Maranhenses", price:100, group:"azul-claro"},
  {type:"metro", name:"Metrô Centro", s:"Centro"},
  {type:"prop", name:"Fernando de Noronha", price:120, group:"azul-claro"},
  {type:"jail", name:"Delegacia / Visita"},
  {type:"prop", name:"Mineirão (BH)", s:"Mineirão", price:140, group:"rosa", stadium:true},
  {type:"util", name:"Usina de Itaipu", s:"Itaipu", ic:"bolt", price:150},
  {type:"prop", name:"Arena Fonte Nova", s:"Fonte Nova", price:140, group:"rosa", stadium:true},
  {type:"prop", name:"Beira-Rio (Porto Alegre)", s:"Beira-Rio", price:160, group:"rosa", stadium:true},
  {type:"rail", name:"Aeroporto do Galeão", s:"Galeão", price:200},
  {type:"prop", name:"Morro do Careca (Natal)", s:"Morro do Careca", price:170, group:"turquesa"},
  {type:"roleta", name:"Roleta da Sorte"},
  {type:"prop", name:"Pedra Furada (Jericoacoara)", s:"Jericoacoara", price:170, group:"turquesa"},
  {type:"prop", name:"Elevador Lacerda (Salvador)", s:"Elevador Lacerda", price:180, group:"turquesa"},
  {type:"prop", name:"Morumbi", price:180, group:"laranja", stadium:true},
  {type:"rail", name:"Aeroporto de Viracopos", s:"Viracopos", price:200},
  {type:"prop", name:"Allianz Parque", price:180, group:"laranja", stadium:true},
  {type:"prop", name:"Arena Corinthians", price:200, group:"laranja", stadium:true},
  {type:"free", name:"Feriadão na Praia"},
  {type:"prop", name:"Pão de Açúcar", price:220, group:"vermelho"},
  {type:"chance", name:"Sorte ou Revés"},
  {type:"prop", name:"Arcos da Lapa", price:220, group:"vermelho"},
  {type:"prop", name:"Cristo Redentor", price:240, group:"vermelho"},
  {type:"rail", name:"Aeroporto de Brasília", s:"Brasília", price:200},
  {type:"prop", name:"Igrejas de Ouro Preto", s:"Ouro Preto", price:240, group:"roxo"},
  {type:"prop", name:"Teatro Amazonas (Manaus)", s:"Teatro Amazonas", price:240, group:"roxo"},
  {type:"util", name:"Sistema Cantareira", s:"Cantareira", ic:"drop", price:150},
  {type:"prop", name:"Jardim Botânico (Curitiba)", s:"Jardim Botânico", price:260, group:"roxo"},
  {type:"prop", name:"Avenida Paulista", price:260, group:"amarelo"},
  {type:"prop", name:"Ponte Estaiada", price:260, group:"amarelo"},
  {type:"rail", name:"Aeroporto dos Guararapes", s:"Guararapes", price:200},
  {type:"prop", name:"Parque Ibirapuera", price:280, group:"amarelo"},
  {type:"gotojail", name:"Vá para a Delegacia"},
  {type:"prop", name:"Praça dos Três Poderes", s:"Três Poderes", price:300, group:"verde"},
  {type:"prop", name:"Catedral de Brasília", s:"Catedral", price:300, group:"verde"},
  {type:"chest", name:"Cofre Comunitário"},
  {type:"prop", name:"Palácio do Planalto", price:320, group:"verde"},
  {type:"rail", name:"Aeroporto de Confins", s:"Confins", price:200},
  {type:"prop", name:"Sambódromo", price:340, group:"grafite"},
  {type:"metro", name:"Metrô Praia", s:"Praia"},
  {type:"prop", name:"Museu do Amanhã", price:340, group:"grafite"},
  {type:"prop", name:"Copacabana", price:360, group:"grafite"},
  {type:"util", name:"Parque Eólico", s:"Parque Eólico", ic:"wind", price:150},
  {type:"prop", name:"Cataratas do Iguaçu", price:380, group:"azul-escuro"},
  {type:"tax", name:"Taxa das Blusinhas", s:"Taxa das Blusinhas", amount:100},
  {type:"prop", name:"Maracanã", price:420, group:"azul-escuro", stadium:true}
];
export const N = BOARD.length, SIDE = N/4, JAIL = SIDE, START_PAY = 300;
export const RAILS = BOARD.map((s,i) => s.type==="rail"?i:-1).filter(i => i>=0), UTILS = BOARD.map((s,i) => s.type==="util"?i:-1).filter(i => i>=0), METROS = BOARD.map((s,i) => s.type==="metro"?i:-1).filter(i => i>=0);
/* Do mapa antigo, de 40 casas, para este: usado ao abrir partidas salvas antes da ampliação */
export const FROM40 = [0,1,2,3,4,7,10,9,11,13,14,15,16,17,18,19,24,45,26,27,28,29,30,31,32,33,38,39,36,41,42,43,44,45,46,47,30,53,54,55];
export const BUILD_NAMES = {
  stadium:["Terreno","Arquibancada","Cobertura","Telão","Camarotes","Arena completa"],
  city:["Terreno","Casa","Sobrado","Prédio","Torre","Arranha-céu"]
};
export const buildName = (i, n) => (BOARD[i].stadium ? BUILD_NAMES.stadium : BUILD_NAMES.city)[n];
// Eventos que mudam as regras durante uma rodada
const BEACH = new Set(["Boa Viagem (Recife)","Lençóis Maranhenses","Fernando de Noronha","Morro do Careca (Natal)","Pedra Furada (Jericoacoara)","Copacabana"]);
export const EVENTS = [
  {id:"classico", title:"Dia de Clássico", text:"Estádios cobram aluguel em dobro nesta rodada.", mult:i => BOARD[i].stadium ? 2 : 1},
  {id:"copa", title:"Copa do Mundo", text:"Estádios cobram ×3 nesta rodada!", mult:i => BOARD[i].stadium ? 3 : 1},
  {id:"boom", title:"Mercado aquecido", text:"Todos os aluguéis ×1,5 nesta rodada.", mult:() => 1.5},
  {id:"crise", title:"Crise econômica", text:"Todos os aluguéis pela metade nesta rodada.", mult:() => .5},
  {id:"carnaval", title:"Carnaval", text:"Passar pela Partida rende +R$ 100 extra nesta rodada.", partida:100},
  {id:"junina", title:"Festa Junina", text:"Passar pela Partida rende +R$ 200 extra nesta rodada!", partida:200},
  {id:"turismo", title:"Alta temporada", text:"Marrom, azul-claro, turquesa e vermelho cobram em dobro nesta rodada.", mult:i => ["marrom","azul-claro","turquesa","vermelho"].includes(BOARD[i].group) ? 2 : 1},
  {id:"greve", title:"Greve dos aeroportuários", text:"Aeroportos não cobram aluguel nesta rodada.", mult:i => BOARD[i].type === "rail" ? 0 : 1},
  {id:"apagao", title:"Apagão", text:"Companhias de energia e água não cobram nesta rodada.", mult:i => BOARD[i].type === "util" ? 0 : 1},
  {id:"eco", title:"Turismo ecológico", text:"Lima e azul-escuro cobram em dobro nesta rodada.", mult:i => ["lima","azul-escuro"].includes(BOARD[i].group) ? 2 : 1},
  {id:"virada", title:"Virada Cultural", text:"Roxo, verde e grafite cobram ×1,5 nesta rodada.", mult:i => ["roxo","verde","grafite"].includes(BOARD[i].group) ? 1.5 : 1},
  {id:"mutirao", title:"Mutirão de obras", text:"Construir custa metade nesta rodada. Aproveite!", cost:.5},
  {id:"cimento", title:"Alta do cimento", text:"Construir custa 50% mais nesta rodada.", cost:1.5},
  {id:"feriadao", title:"Feriadão prolongado", text:"Todo mundo foi à praia: imóveis de praia cobram em dobro nesta rodada.", mult:i => BEACH.has(BOARD[i].name) ? 2 : 1},
  {id:"friagem", title:"Frente fria", text:"Chove no litoral: imóveis de praia cobram metade nesta rodada.", mult:i => BEACH.has(BOARD[i].name) ? .5 : 1},
  {id:"calorao", title:"Onda de calor", text:"Ar-condicionado no máximo: companhias cobram ×3 nesta rodada.", mult:i => BOARD[i].type === "util" ? 3 : 1},
  {id:"embarque", title:"Aeroportos lotados", text:"Aeroportos cobram em dobro nesta rodada.", mult:i => BOARD[i].type === "rail" ? 2 : 1},
  {id:"megashow", title:"Megashow na areia", text:"Copacabana e o grupo grafite cobram ×3 nesta rodada!", mult:i => BOARD[i].group === "grafite" ? 3 : 1},
  {id:"inquilino", title:"Mês do inquilino", text:"Terrenos sem obra não cobram aluguel nesta rodada.", mult:(i, G) => BOARD[i].type === "prop" && !G.houses[i] ? 0 : 1},
  {id:"luxo", title:"Selo de luxo", text:"Imóveis com obra de nível 3 ou mais cobram em dobro nesta rodada.", mult:(i, G) => G.houses[i] > 2 ? 2 : 1},
  {id:"decimo", title:"Décimo terceiro", text:"Passar pela Partida rende +R$ 300 extra nesta rodada!", partida:300},
  {id:"atraso", title:"Salário atrasado", text:"Passar pela Partida rende R$ 150 a menos nesta rodada.", partida:-150},
  {id:"novela", title:"Cenário de novela", text:"Rosa, laranja e amarelo cobram ×1,5 nesta rodada.", mult:i => ["rosa","laranja","amarelo"].includes(BOARD[i].group) ? 1.5 : 1},
  {id:"liquida", title:"Liquidação de material", text:"Construir custa 30% menos nesta rodada.", cost:.7}
];
export const CHANCE = [
  {t:"Seu investimento rendeu. Receba R$ 150.", a:"money", v:150},
  {t:"Multa de trânsito. Pague R$ 50.", a:"money", v:-50},
  {t:"Avance até o Maracanã.", a:"move", v:55},
  {t:"Volte 3 casas.", a:"steps", v:-3},
  {t:"Vá direto para a delegacia.", a:"jail"},
  {t:"Habeas corpus. Guarde esta carta.", a:"jailfree"},
  {t:"Seu prédio precisa de reparos: R$ 25 por construção, R$ 100 por prédio completo.", a:"repairs", v:25, v2:100},
  {t:"Aniversário da empresa: receba R$ 50 de cada jogador.", a:"collectEach", v:50},
  {t:"Avance até o aeroporto mais próximo e pague o dobro do aluguel se tiver dono.", a:"nearestRail"},
  {t:"Venda de garagem: receba R$ 80.", a:"money", v:80},
  {t:"Pague R$ 100 de manutenção das suas ruas.", a:"money", v:-100},
  {t:"Avance até a Partida e receba R$ 300.", a:"move", v:0},
  {t:"Herança inesperada: receba R$ 200.", a:"money", v:200},
  {t:"Você foi eleito síndico: pague R$ 40 a cada jogador.", a:"payEach", v:40},
  {t:"Mega-Sena! Você acertou os números: receba R$ 500.", a:"money", v:500},
  {t:"Golpe do PIX! Você perdeu R$ 300.", a:"money", v:-300},
  {t:"Aposta! Cara ganha R$ 300, coroa perde R$ 200.", a:"gamble", win:300, lose:200},
  {t:"Troque de lugar com o jogador mais rico.", a:"swap"}
];
export const CHEST = [
  {t:"Erro do banco a seu favor: receba R$ 200.", a:"money", v:200},
  {t:"Conta do hospital: pague R$ 100.", a:"money", v:-100},
  {t:"Restituição de imposto: receba R$ 120.", a:"money", v:120},
  {t:"Habeas corpus. Guarde esta carta.", a:"jailfree"},
  {t:"Vá direto para a delegacia.", a:"jail"},
  {t:"Prêmio de beleza do bairro: receba R$ 60.", a:"money", v:60},
  {t:"Seguro do carro venceu: pague R$ 80.", a:"money", v:-80},
  {t:"Você vendeu um lote: receba R$ 150.", a:"money", v:150},
  {t:"Doação para a praça: pague R$ 50.", a:"money", v:-50},
  {t:"Reembolso da faculdade: receba R$ 90.", a:"money", v:90},
  {t:"Conserto do telhado: R$ 20 por construção, R$ 80 por prédio completo.", a:"repairs", v:20, v2:80},
  {t:"Fundo de férias: receba R$ 100.", a:"money", v:100},
  {t:"Taxa escolar: pague R$ 70.", a:"money", v:-70},
  {t:"Avance até a Partida e receba R$ 300.", a:"move", v:0},
  {t:"Reforma gratuita! Ganhe uma construção grátis em uma propriedade sua (se tiver grupo completo).", a:"freebuild"},
  {t:"A vistoria embargou uma obra sua: perca uma construção.", a:"losebuild"},
  {t:"Jogo do bicho! Ganhe R$ 400 ou perca R$ 250 no palpite.", a:"gamble", win:400, lose:250},
  {t:"Pré-sal no seu bairro: receba R$ 100 de cada jogador.", a:"collectEach", v:100}
];
