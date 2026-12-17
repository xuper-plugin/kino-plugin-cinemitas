// IMDb id learned when a title opens (series page for episodes, movie page for the player), then put on later list items.
import test from "node:test";
import assert from "node:assert/strict";
import { channel } from "../src/kit/content.js";
import * as site from "../src/site.js";

const link = (tt) => `<div class="wp-content"><p>Neo... <a href="https://www.imdb.com/title/${tt}/fullcredits/cast?ref_=tt_ov_st_sm">Keanu</a></p></div>`;
const PAGES = {
  "https://cinemitas.org/movies/matrix/": link("tt0133093"),
  "https://cinemitas.org/tvshows/breaking-badd/": "<span class='se-t'>1</span><ul><li class='mark-1'><img src='https://i/e.jpg'></div><div class='numerando'>1 - 1</div><a href='https://cinemitas.org/episodes/bb-1x1/'>Piloto</a></li></ul>" + link("tt0903747"),
  "https://cinemitas.org/tvshows/saul/": "<span class='se-t'>1</span><ul></ul><p>sin enlace</p>",
  "https://cinemitas.org/movies/mixta/": link("tt0133093") + link("tt0234215"),
  "https://cinemitas.org/episodes/bb-1x1/": link("tt0903747"),
};
function setup() {
  const store = new Map();
  globalThis.kino = {
    lang: "es",
    storage: { get: (k) => store.get(k) ?? null, set: (k, v) => store.set(k, v) },
    fetch: async (url) => ({ text: async () => PAGES[url] ?? "" }),
  };
  return store;
}
const card = (u, type) => ({ url: u, title: "T", thumb: "https://cinemitas.org/wp-content/uploads/2024/05/abc123-90x135.jpg", type });
const ch = () => channel({ ...site, search: async () => [card("https://cinemitas.org/movies/matrix/", "movie"), card("https://cinemitas.org/tvshows/breaking-badd/", "tvshow")] });

test("imdbOf: parsed from the description link; none or disagreeing links give no id", () => {
  assert.equal(site.imdbOf(PAGES["https://cinemitas.org/movies/matrix/"]), "tt0133093");
  assert.equal(site.imdbOf("<p>nada</p>"), "");
  assert.equal(site.imdbOf(PAGES["https://cinemitas.org/movies/mixta/"]), "");
  assert.equal(site.imdbOf('<a href="https://imdb.com/title/tt12/">x</a>'), "");
});

test("opening a series and a movie teaches the id; a later list item with the same ref carries it, poster untouched", async () => {
  setup();
  const c = ch();
  assert.equal((await c.search({ q: "x" })).some((i) => i.ids), false);
  await c.episodes("s|https://cinemitas.org/tvshows/breaking-badd/");
  await site.findvideos("https://cinemitas.org/movies/matrix/");
  const [m, s] = await c.search({ q: "x" });
  assert.deepEqual(m.ids, { imdb: "tt0133093" });
  assert.deepEqual(s.ids, { imdb: "tt0903747" });
  assert.equal(m.poster, "https://cinemitas.org/wp-content/uploads/2024/05/abc123-90x135.jpg");
});

test("a page without the link, disagreeing links, or an episode page teach nothing", async () => {
  const store = setup();
  await site.seasons("https://cinemitas.org/tvshows/saul/");
  await site.findvideos("https://cinemitas.org/movies/mixta/");
  await site.findvideos("https://cinemitas.org/episodes/bb-1x1/");
  assert.equal(store.size, 0);
  assert.equal(site.knownIds("m|https://cinemitas.org/movies/matrix/"), null);
});
