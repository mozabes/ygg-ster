#!/usr/bin/env node
import 'dotenv/config';
import { dirname, join } from 'node:path';
import { Command } from 'commander';
import { loadConfig } from './lib/config.js';
import { generateList } from './commands/generateList.js';
import { enrichSongs } from './commands/enrich.js';
import { buildCards } from './commands/buildCards.js';
import { importCsv } from './commands/importCsv.js';

const DEFAULT_CONFIG = 'decks/base/deck.json';

const program = new Command();

program.name('yggster').description('Generate a printable Hitster-style music card deck');

program
  .command('generate-list')
  .description('Use Claude to generate the song list for the deck')
  .option('-c, --config <path>', 'deck config file', DEFAULT_CONFIG)
  .option('-o, --out <path>', 'output songs JSON path (default: songs.json next to the config)')
  .action(async (opts) => {
    const config = loadConfig(opts.config);
    const outPath = opts.out ?? join(dirname(opts.config), 'songs.json');
    await generateList(config, outPath);
  });

program
  .command('import-csv <csv>')
  .description('Import a pipe-delimited "Card #|Song|Artist|Year" CSV as a pack\'s song list')
  .option('-c, --config <path>', 'deck config file', DEFAULT_CONFIG)
  .option('-o, --out <path>', 'output songs JSON path (default: songs.json next to the config)')
  .action(async (csv, opts) => {
    const outPath = opts.out ?? join(dirname(opts.config), 'songs.json');
    await importCsv(csv, outPath);
  });

program
  .command('enrich')
  .description('Resolve each song to a streaming link via the configured provider')
  .option('-c, --config <path>', 'deck config file', DEFAULT_CONFIG)
  .option('-i, --in <path>', 'input songs JSON path (default: songs.json next to the config)')
  .option('-o, --out <path>', 'output enriched JSON path (default: enriched.json next to the config)')
  .option('-p, --provider <name>', 'override deck.provider from config')
  .action(async (opts) => {
    const config = loadConfig(opts.config);
    const provider = opts.provider ?? config.deck.provider;
    const dir = dirname(opts.config);
    const inPath = opts.in ?? join(dir, 'songs.json');
    const outPath = opts.out ?? join(dir, 'enriched.json');
    await enrichSongs(inPath, outPath, provider);
  });

program
  .command('build-cards')
  .description('Render printable double-sided SVG card sheets')
  .option('-c, --config <path>', 'deck config file', DEFAULT_CONFIG)
  .option('-i, --in <path>', 'input enriched JSON path (default: enriched.json next to the config)')
  .option('-o, --out-dir <path>', 'output directory for SVG sheets (default: cards/ next to the config)')
  .action(async (opts) => {
    const config = loadConfig(opts.config);
    const dir = dirname(opts.config);
    const inPath = opts.in ?? join(dir, 'enriched.json');
    const outDir = opts.outDir ?? join(dir, 'cards');
    await buildCards(inPath, outDir, config.layout, config.redirect);
  });

program
  .command('run')
  .description('Run the full pipeline: generate-list -> enrich -> build-cards, all alongside the config file')
  .option('-c, --config <path>', 'deck config file', DEFAULT_CONFIG)
  .action(async (opts) => {
    const config = loadConfig(opts.config);
    const dir = dirname(opts.config);
    const songsPath = join(dir, 'songs.json');
    const enrichedPath = join(dir, 'enriched.json');
    const cardsDir = join(dir, 'cards');

    await generateList(config, songsPath);
    await enrichSongs(songsPath, enrichedPath, config.deck.provider);
    await buildCards(enrichedPath, cardsDir, config.layout, config.redirect);
  });

program.parseAsync(process.argv);
