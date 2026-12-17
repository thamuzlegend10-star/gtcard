# Bundled fonts

All five fonts are free software under the SIL Open Font License 1.1 (https://openfontlicense.org), downloaded from Google Fonts.

| File | Family | Use | Source |
| --- | --- | --- | --- |
| `Bangers.woff` | Bangers | comic callouts, banners, villain names | https://fonts.google.com/specimen/Bangers |
| `LilitaOne.woff` | Lilita One | headings, card names | https://fonts.google.com/specimen/Lilita+One |
| `Rubik.woff` | Rubik (variable, weight 300 to 900) | body text | https://fonts.google.com/specimen/Rubik |
| `SpaceGrotesk.woff` | Space Grotesk (variable, weight 300 to 700) | numbers, HP, timers | https://fonts.google.com/specimen/Space+Grotesk |
| `Nunito.woff` | Nunito (variable, weight 200 to 1000) | fallback body face | https://fonts.google.com/specimen/Nunito |

Each file is a Latin subset (Basic Latin, Latin-1, general punctuation and a few symbols) of the original `.ttf`, saved as WOFF with hinting removed. Made with fontTools:

```bash
pyftsubset Font.ttf --unicodes="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" \
  --flavor=woff --no-hinting --layout-features='kern,liga,calt,ccmp,locl,mark,mkmk,tnum,lnum' --output-file=Font.woff
```

`npm run build` embeds these files in `game.css`, so opening `index.html` from disk works with no server.
