# Cacato — A Grande Chuva de Bananas

Jogo infantil 2D de aventura tropical desenvolvido com **PixiJS 8**, **TypeScript**, **Vite**, **WebGL**, **Web Audio API** e **LocalStorage**, preparado para publicação estática no **Cloudflare Workers Static Assets**.

## Sobre o jogo

Ajude o macaquinho **Cacato** a coletar bananas em 8 fases tropicais cheias de cor enquanto seu amigo brincalhão **Caquito** arremessa cocos, cascas de banana, galhos, frutas estragadas, pedras, bolas de lama e baldes de água do alto das árvores!

- **8 Fases completas** com cenários únicos (Bosque das Bananeiras, A Primeira Travessura, Confusão na Floresta, A Grande Cachoeira, Tempestade Tropical, A Floresta Encantada, A Montanha dos Macacos e O Grande Desafio de Caquito).
- **Cena animada final** com Cacato e Caquito fazendo as pazes e comemorando na floresta.
- **Modo Chuva Infinita** desbloqueado após concluir a Fase 2.
- **Personalização** (chapéus, lenços e cestas) desbloqueada exclusivamente pela progressão.
- **Álbum de conquistas**, medalhas e estrelas por fase.
- **Áudio procedural original** via Web Audio API com controles independentes para música e efeitos.
- **Desempenho otimizado** com PixiJS WebGL, *object pooling*, três perfis gráficos (Econômico, Equilibrado e Alto) e pausa automática ao alternar abas.
- **Segurança infantil**: sem anúncios, sem login, sem rastreamento, sem compras e sem links externos.

## Comandos

```bash
npm install      # Instala as dependências
npm run dev      # Inicia o servidor de desenvolvimento
npm run build    # Gera a build estática em dist/
npm run preview  # Visualiza a build localmente
npm run deploy   # Publica no Cloudflare Workers Static Assets
```

## Arquitetura

- `src/game/config.ts` — Definições centralizadas das 8 fases, dificuldades, acessórios e conquistas.
- `src/game/types.ts` — Tipos compartilhados entre simulação, renderização e interface.
- `src/game/logic.ts` — Regras puras de pontuação, combos, estrelas, justiça no spawn e colisões AABB.
- `src/game/pool.ts` — Implementação de *object pooling* para itens, partículas e popups.
- `src/game/storage.ts` — Persistência local segura em `localStorage`.
- `src/game/audio.ts` — Sintetizador tropical (marimba, ambiente, efeitos cartunescos).
- `src/game/sprites.ts` — Gerador de texturas cartoon de alta resolução para os itens.
- `src/game/characters.ts` — Rigs animados de Cacato e Caquito em PixiJS.
- `src/game/engine.ts` — Motor principal PixiJS 8 (game loop, cenários parallax, partículas, cena final).
- `src/App.tsx` — Interface mobile-first (menus, HUD, diálogos, conquistas, personalização e configurações).
