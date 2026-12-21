# Third-party notices and credits

The MIT licence (`LICENSE`) covers only the original source code and tools in this repository.
It grants no rights to any content of Star Wars: Knights of the Old Republic, Devil May Cry 4,
Devil May Cry 5, or any other game, which belongs to its owners.

## Included

- **three.js** r160 (`game/vendor/three.module.js`): Copyright 2010-2023 three.js authors,
  MIT licence. https://threejs.org/

## Included in the release download only (not in the source repository)

Bundled in `runtime/python/` by `tools/build_runtime.ps1`, unmodified, each with its licence file:

- **Python** 3.12 embeddable package: Python Software Foundation License. https://www.python.org/
- **NumPy**: BSD 3-Clause licence (its wheel also carries OpenBLAS and other bundled libraries'
  licences). https://numpy.org/
- **mmh3**: MIT licence. https://github.com/hajimes/mmh3
- **zstandard** (python-zstandard): BSD 3-Clause licence. https://github.com/indygreg/python-zstandard

Bundled in `runtime/vgmstream/`, the official Windows build, unmodified (a source checkout downloads
it during setup instead). Used to decode the DMC5 voice and sound banks; licence texts are in
`runtime/vgmstream/COPYING` and `runtime/vgmstream/licenses/`:

- **vgmstream** r2168: ISC-style licence. https://github.com/vgmstream/vgmstream
- **FFmpeg** (`av*.dll`, `swresample*.dll`): LGPL 2.1 or later. Source: https://ffmpeg.org/ and the
  build scripts in the vgmstream repository
- **mpg123** (`libmpg123-0.dll`): LGPL 2.1. Source: https://www.mpg123.de/
- **libvorbis**, **Speex**, **CELT**: BSD licences, Xiph.Org. https://xiph.org/

These are separate DLLs that you may replace with your own builds.

Bundled in `runtime/webview2/` by `tools/build_launcher.ps1`, from the official NuGet package, unmodified,
with its `LICENSE.txt` and `NOTICE.txt`. Used by the launcher's game window:

- **Microsoft Edge WebView2 SDK** (`Microsoft.Web.WebView2.Core.dll`, `Microsoft.Web.WebView2.WinForms.dll`,
  `WebView2Loader.dll`): Copyright Microsoft Corporation, BSD 3-Clause-style licence.
  https://www.nuget.org/packages/Microsoft.Web.WebView2

## Format references (no code copied)

- RE Engine (DMC5) mesh / motion layouts: alphaZomega's *fmt_RE_MESH* Noesis plugin,
  https://github.com/alphazolam/fmt_RE_MESH-Noesis-Plugin
- KOTOR (Odyssey engine) MDL / MDX / KEY / BIF / ERF / GFF / TPC layouts: the xoreos project
  documentation and kotorblender.

## Game content

All characters, models, areas, animations, music, voices and sound effects belong to their
owners (Lucasfilm / Disney, Aspyr, BioWare, Capcom). None of it is distributed with this mod;
it is converted locally from the player's own copies.
