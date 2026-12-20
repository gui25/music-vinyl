# Music Vinyl Widget

Um widget de vinil flutuante, sem fundo, sempre no topo da tela e com estética dark/glossy para Windows. Ele captura automaticamente a capa e os controles da música tocando no YouTube, navegador, Spotify ou qualquer app de mídia do Windows (SMTC) e captura o áudio em tempo real (WASAPI Loopback) para permitir **scratching reverso e avançado** diretamente no disco.

## Como executar

Dê um duplo clique em **`Iniciar Vinyl.bat`** na pasta do projeto, ou execute no seu terminal:

```bash
npm start
```

## Gerar Instalador / Executável (Multi-OS)

O gerador detecta automaticamente o sistema operacional (`Windows`, `macOS` ou `Linux`):

- **Windows:** duplo clique em **`Gerar Instalador.bat`** ou `npm run build:installer` (gera instalador `Setup .exe` + `Portable .exe` em `dist/`, já com `MediaBridge.exe` embutido).
- **macOS / Linux:** `./build-installer.sh` ou `npm run build:installer` (gera `.dmg`/`.zip` no Mac e `.AppImage`/`.deb` no Linux).

## Idiomas (10 línguas)

O idioma é detectado automaticamente na primeira abertura e pode ser trocado a qualquer momento no menu do botão direito (**Idioma / Language**) ou na bandeja do sistema: English, Português (Brasil), Español, Français, Deutsch, Italiano, 日本語, 한국어, 简体中文 e Русский.

Se precisar recompilar a ponte nativa (.NET 9):

```bash
npm run build:bridge
```

## Controles e Interações

- **Arrastar o vinil (Scratch):** segure e arraste no disco para voltar (som reverso + chiado de agulha proporcional à velocidade) ou avançar a música; o player acompanha em tempo real e pula para o ponto exato ao soltar.
- **Clicar na pinça (braço do vinil):** anima o braço levantando e se afastando do disco enquanto pausa a música; ao clicar novamente, o braço volta suavemente para cima do vinil e despausa a faixa.
- **Seletor rotativo (Switch no canto inferior esquerdo):**
  - **Esquerda (Livre):** sempre no topo flutuando sobre tudo.
  - **Direita (Travado):** detecta automaticamente o que está atrás do vinil — se houver uma janela/aba (ex.: YouTube no Chrome), trava naquela janela/aba e some ao trocar de aba ou minimizar; se estiver sobre o desktop vazio, fixa na tela do Wallpaper. Clique de novo para destravar.
- **Mover o widget:** arraste pelo pino central ou segure `Alt + Arrastar`.
- **Trocar estilo da capa rápido:** dê um duplo clique no pino central para alternar entre *Imagem no Vinil*, *Capa Translúcida* e *Clássico Preto*.
- **Ajustar tamanho:** `Ctrl + Roda do Mouse` sobre o vinil (180px a 680px) ou pelo menu de contexto.
- **Botão direito (Menu):**
  - Escolher estilo do vinil: **Imagem no Vinil Inteiro** (padrão), **Capa Translúcida** ou **Vinil Clássico + Selo Central**.
  - Escolher **Vídeo Local (MP4/WebM)** para reproduzir no fundo do vinil (com opção de girar ou manter reto).
  - Ajustar nível de **Chiado / Textura de Vinil** (Desligado / Sutil / Vintage).
  - Alternar fonte de mídia (YouTube, Chrome, Spotify, etc.).
  - Fixar posição/tamanho, Sempre no topo, ou Modo Pass-through (ignorar cliques).
