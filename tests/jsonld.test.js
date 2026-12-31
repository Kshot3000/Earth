import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The landing page carries one JSON-LD block so search engines can read the
// game's name, description, image and free offer without guessing from the
// prose. Every field is copied from a source already in the tree (the page's
// own meta tags, package.json, LICENSE); these tests keep them in step.
const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const licence = fs.readFileSync(new URL('../LICENSE', import.meta.url), 'utf8');

const blocks = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
const meta = (attr, name) =>
  page.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1];

test('the landing page has exactly one JSON-LD block and it parses', () => {
  assert.equal(blocks.length, 1);
  assert.doesNotThrow(() => JSON.parse(blocks[0][1]));
});

const data = blocks.length === 1 ? JSON.parse(blocks[0][1]) : {};

test('it describes this game at the site address', () => {
  assert.equal(data['@context'], 'https://schema.org');
  assert.equal(data['@type'], 'VideoGame');
  assert.equal(data.name, meta('property', 'og:title'));
  assert.equal(data.url, pkg.homepage);
  assert.equal(data.url, meta('property', 'og:url'));
});

test('description and image match the page meta tags', () => {
  assert.equal(data.description, meta('name', 'description'));
  assert.equal(data.image, meta('property', 'og:image'));
});

test('it plays in a web browser and costs nothing, as the page says', () => {
  assert.equal(data.gamePlatform, 'Web browser');
  assert.match(page, /Free and <a href=/);
  assert.equal(data.offers?.['@type'], 'Offer');
  assert.equal(data.offers?.price, '0');
  assert.equal(data.offers?.priceCurrency, 'USD');
});

test('author and licence match LICENSE and package.json', () => {
  const holder = licence.match(/Copyright \(c\) \d{4} (.+)/)?.[1].trim();
  assert.equal(data.author?.name, holder);
  assert.equal(pkg.license, 'MIT');
  assert.match(licence, /^MIT License/);
  assert.equal(data.license, 'https://spdx.org/licenses/MIT.html');
});

test('the code repository is the one package.json names', () => {
  const repo = pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '');
  assert.equal(data.codeRepository, repo);
});
