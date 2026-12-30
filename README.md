# Magnata Imobiliário

Jogo de tabuleiro 3D em português: compre cartões-postais do Brasil, construa, negocie e leve os rivais à falência.
É um app web instalável (PWA): funciona no celular e no computador, em tela cheia e sem internet.

**Jogar:** https://viniciusliniker1-spec.github.io/magnata/

![Partida em andamento](capturas/larga.jpg)

## Modos

- **Partida clássica:** de 2 a 6 jogadores, entre pessoas no mesmo aparelho e robôs, num mapa de 56 casas com 43 opções de compra.
- **Duelo 1x1:** partida curta com escolha inicial de imóveis e golpes de uso único.
- **Online:** até 6 pessoas. Crie uma mesa e mande o link ou o código de 6 caracteres. Ninguém precisa de conta.

## Recursos

Leilão, negociação com contraproposta, metrô, roleta, empréstimo no banco, bolsa de valores, metas da partida, cartas na manga, caixas surpresa, votações da mesa e eventos a cada rodada.
Qualquer imóvel com dono pode ser negociado com qualquer jogador, a qualquer momento.

## Instalar

- **Android e computador (Chrome ou Edge):** toque em "Instalar o app no aparelho" na tela inicial.
- **iPhone e iPad (Safari):** Compartilhar, depois Adicionar à Tela de Início.

## Como funciona

Não há etapa de build: são arquivos estáticos, servidos direto da raiz.

| Arquivo | Função |
| --- | --- |
| `js/game.js` | Regras, turnos, robôs, negociação, interface e mesa online |
| `js/world.js`, `js/models.js` | Tabuleiro, câmera, efeitos e miniaturas em 3D (Three.js, em `lib/`) |
| `js/data.js` | Casas, cartas e eventos |
| `js/link.js` | Conexão das mesas online |
| `js/app.js`, `sw.js` | Instalação, uso offline e atualização |

**Atualizações:** o app compara seus arquivos com os do site e avisa quando há versão nova. Não é preciso mudar número de versão.
Ao criar um arquivo novo no jogo, inclua-o na lista `FILES` de `sw.js`.

**Online:** um aparelho por vez roda a partida. Começa com quem criou a mesa e passa sozinho para outro jogador se esse
aparelho sair da tela, fechar ou perder a rede. Quem se ausenta é substituído por um robô até voltar. As mensagens passam cifradas
por servidores MQTT públicos e gratuitos (EMQX, HiveMQ, Mosquitto e Eclipse), sem garantia de disponibilidade.
Para usar um servidor próprio, troque os endereços em `SERVERS`, em `js/link.js`.

## Rodar no computador

```
python3 -m http.server 8000
```

Abra http://localhost:8000.
