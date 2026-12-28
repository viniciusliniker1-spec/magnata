/* Tabuleiro, cartas e eventos */
export const GROUPS = {
  marrom:{house:50}, "azul-claro":{house:50}, rosa:{house:100}, laranja:{house:100},
  vermelho:{house:150}, amarelo:{house:150}, verde:{house:200}, "azul-escuro":{house:200}
};
export const COLORS = {marrom:"#96603a","azul-claro":"#62c8ea",rosa:"#ee5fa0",laranja:"#ff8c2e",vermelho:"#e5392f",amarelo:"#ffcb1f",verde:"#22a35a","azul-escuro":"#2b55c4"};
export const LIGHT = new Set(["azul-claro","amarelo","laranja","rosa"]);
// Tabuleiro brasileiro. ic = ícone; stadium = estádio de futebol.
export const BOARD = [
  {type:"start", name:"Partida"},
  {type:"prop", name:"Ver-o-Peso (Belém)", s:"Ver-o-Peso", price:60, group:"marrom"},
  {type:"chest", name:"Cofre Comunitário"},
  {type:"prop", name:"Pelourinho (Salvador)", s:"Pelourinho", price:60, group:"marrom"},
  {type:"tax", name:"Leão do Imposto de Renda", s:"Leão do IR", amount:200},
  {type:"rail", name:"Aeroporto de Congonhas", s:"Congonhas", price:200},
  {type:"prop", name:"Boa Viagem (Recife)", s:"Boa Viagem", price:100, group:"azul-claro"},
  {type:"chance", name:"Sorte ou Revés"},
  {type:"prop", name:"Lençóis Maranhenses", price:100, group:"azul-claro"},
  {type:"prop", name:"Fernando de Noronha", price:120, group:"azul-claro"},
  {type:"jail", name:"Delegacia / Visita"},
  {type:"prop", name:"Mineirão (BH)", s:"Mineirão", price:140, group:"rosa", stadium:true},
  {type:"util", name:"Usina de Itaipu", s:"Itaipu", price:150},
  {type:"prop", name:"Arena Fonte Nova", s:"Fonte Nova", price:140, group:"rosa", stadium:true},
  {type:"prop", name:"Beira-Rio (Porto Alegre)", s:"Beira-Rio", price:160, group:"rosa", stadium:true},
  {type:"rail", name:"Aeroporto do Galeão", s:"Galeão", price:200},
  {type:"prop", name:"Morumbi", price:180, group:"laranja", stadium:true},
  {type:"chest", name:"Cofre Comunitário"},
  {type:"prop", name:"Allianz Parque", price:180, group:"laranja", stadium:true},
  {type:"prop", name:"Arena Corinthians", price:200, group:"laranja", stadium:true},
  {type:"free", name:"Feriadão na Praia"},
  {type:"prop", name:"Pão de Açúcar", price:220, group:"vermelho"},
  {type:"chance", name:"Sorte ou Revés"},
  {type:"prop", name:"Arcos da Lapa", price:220, group:"vermelho"},
  {type:"prop", name:"Cristo Redentor", price:240, group:"vermelho"},
  {type:"rail", name:"Aeroporto de Brasília", s:"Brasília", price:200},
  {type:"prop", name:"Avenida Paulista", price:260, group:"amarelo"},
  {type:"prop", name:"Ponte Estaiada", price:260, group:"amarelo"},
  {type:"util", name:"Sistema Cantareira", s:"Cantareira", price:150},
  {type:"prop", name:"Parque Ibirapuera", price:280, group:"amarelo"},
  {type:"gotojail", name:"Vá para a Delegacia"},
  {type:"prop", name:"Praça dos Três Poderes", s:"Três Poderes", price:300, group:"verde"},
  {type:"prop", name:"Catedral de Brasília", s:"Catedral", price:300, group:"verde"},
  {type:"chest", name:"Cofre Comunitário"},
  {type:"prop", name:"Palácio do Planalto", s:"Palácio do Planalto", price:320, group:"verde"},
  {type:"rail", name:"Aeroporto de Confins", s:"Confins", price:200},
  {type:"chance", name:"Sorte ou Revés"},
  {type:"prop", name:"Cataratas do Iguaçu", price:350, group:"azul-escuro"},
  {type:"tax", name:"Taxa das Blusinhas", s:"Taxa das Blusinhas", amount:100},
  {type:"prop", name:"Maracanã", price:400, group:"azul-escuro", stadium:true}
];
export const BUILD_NAMES = {
  stadium:["Terreno","Arquibancada","Cobertura","Telão","Camarotes","Arena completa"],
  city:["Terreno","Casa","Sobrado","Prédio","Torre","Arranha-céu"]
};
export const buildName = (i, n) => (BOARD[i].stadium ? BUILD_NAMES.stadium : BUILD_NAMES.city)[n];
// Eventos que mudam as regras durante uma rodada
export const EVENTS = [
  {id:"classico", title:"Dia de Clássico", text:"Estádios cobram aluguel em dobro nesta rodada.", mult:i => BOARD[i].stadium ? 2 : 1},
  {id:"copa", title:"Copa do Mundo", text:"Estádios cobram ×3 nesta rodada!", mult:i => BOARD[i].stadium ? 3 : 1},
  {id:"boom", title:"Mercado aquecido", text:"Todos os aluguéis ×1,5 nesta rodada.", mult:() => 1.5},
  {id:"crise", title:"Crise econômica", text:"Todos os aluguéis pela metade nesta rodada.", mult:() => .5},
  {id:"carnaval", title:"Carnaval", text:"Passar pela Partida rende +R$ 100 extra nesta rodada.", partida:100},
  {id:"junina", title:"Festa Junina", text:"Passar pela Partida rende +R$ 200 extra nesta rodada!", partida:200},
  {id:"turismo", title:"Alta temporada", text:"Marrom, azul-claro e vermelho cobram em dobro nesta rodada.", mult:i => ["marrom","azul-claro","vermelho"].includes(BOARD[i].group) ? 2 : 1},
  {id:"greve", title:"Greve dos aeroportuários", text:"Aeroportos não cobram aluguel nesta rodada.", mult:i => BOARD[i].type === "rail" ? 0 : 1},
  {id:"apagao", title:"Apagão", text:"Companhias de energia e água não cobram nesta rodada.", mult:i => BOARD[i].type === "util" ? 0 : 1},
  {id:"mutirao", title:"Mutirão de obras", text:"Construir custa metade nesta rodada. Aproveite!", cost:.5},
  {id:"cimento", title:"Alta do cimento", text:"Construir custa 50% mais nesta rodada.", cost:1.5}
];
export const CHANCE = [
  {t:"Seu investimento rendeu. Receba R$ 150.", a:"money", v:150},
  {t:"Multa de trânsito. Pague R$ 50.", a:"money", v:-50},
  {t:"Avance até o Maracanã.", a:"move", v:39},
  {t:"Volte 3 casas.", a:"steps", v:-3},
  {t:"Vá direto para a delegacia.", a:"jail"},
  {t:"Habeas corpus. Guarde esta carta.", a:"jailfree"},
  {t:"Seu prédio precisa de reparos: R$ 25 por construção, R$ 100 por prédio completo.", a:"repairs", v:25, v2:100},
  {t:"Aniversário da empresa: receba R$ 50 de cada jogador.", a:"collectEach", v:50},
  {t:"Avance até o aeroporto mais próximo e pague o dobro do aluguel se tiver dono.", a:"nearestRail"},
  {t:"Venda de garagem: receba R$ 80.", a:"money", v:80},
  {t:"Pague R$ 100 de manutenção das suas ruas.", a:"money", v:-100},
  {t:"Avance até a Partida e receba R$ 200.", a:"move", v:0},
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
  {t:"Avance até a Partida e receba R$ 200.", a:"move", v:0},
  {t:"Reforma gratuita! Ganhe uma construção grátis em uma propriedade sua (se tiver grupo completo).", a:"freebuild"},
  {t:"A vistoria embargou uma obra sua: perca uma construção.", a:"losebuild"},
  {t:"Jogo do bicho! Ganhe R$ 400 ou perca R$ 250 no palpite.", a:"gamble", win:400, lose:250},
  {t:"Pré-sal no seu bairro: receba R$ 100 de cada jogador.", a:"collectEach", v:100}
];
