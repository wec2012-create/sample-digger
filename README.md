# Sample digger

Type a song, hear the record it sampled, see how it was flipped, and find records to sample next. A plain static site: no accounts, no API keys, no AI calls, no running costs.

- `index.html`, `style.css`, `app.js`: the site.
- `data.js`: made by `build.py` from `library.py`. Don't edit it by hand.
- `library.py`: the hand-kept breakdowns and the crate of records to sample. Add a line, then run `python build.py`.

Songs in the library open instantly. Anything else is looked up live from Wikipedia and MusicBrainz, matched to Deezer for covers and 30 second previews. Tempo and key are measured in the browser.

Run it locally with `python -m http.server 8123`, then open http://127.0.0.1:8123.

Song text quoted from Wikipedia is under CC BY-SA and links back to its page.
